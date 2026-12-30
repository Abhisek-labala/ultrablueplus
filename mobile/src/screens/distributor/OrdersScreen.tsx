import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  ActivityIndicator,
  TouchableOpacity,
  TextInput,
  ScrollView,
} from 'react-native';
import { Colors } from '../../theme/colors';
import { useTheme } from '../../context/ThemeContext';
import { DistributorAPI, DistributorOrder } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { printOrShareReceipt, InvoiceReceiptData } from '../../utils/receiptGenerator';
import { InvoiceModal } from '../../components/InvoiceModal';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

const PAGE_SIZE = 5;

type OrderStatusFilter = 'ALL' | 'PENDING' | 'APPROVED' | 'BILLED' | 'REJECTED';

const STATUS_FILTERS: Array<{ id: OrderStatusFilter; label: string }> = [
  { id: 'ALL', label: 'All' },
  { id: 'PENDING', label: 'Pending' },
  { id: 'APPROVED', label: 'Approved' },
  { id: 'BILLED', label: 'Billed' },
  { id: 'REJECTED', label: 'Rejected' },
];

const getStatusStyle = (status: string) => {
  const s = (status || '').toUpperCase();
  if (s === 'CONVERTED_TO_INVOICE' || s === 'PAID' || s === 'COMPLETED') {
    return { bg: '#DCFCE7', text: '#15803D', label: 'BILLED & DISPATCHED' };
  }
  if (s === 'APPROVED' || s === 'ADMIN_APPROVED') {
    return { bg: '#E0F2FE', text: '#0284C7', label: 'APPROVED (READY FOR BILLING)' };
  }
  if (s === 'REJECTED') {
    return { bg: '#FEE2E2', text: '#B91C1C', label: 'REJECTED' };
  }
  return { bg: '#FEF3C7', text: '#B45309', label: 'PENDING ADMIN APPROVAL' };
};

const formatItemsSummary = (order: DistributorOrder): string => {
  if (!Array.isArray(order.items) || order.items.length === 0) {
    return 'Wholesale Stock Requisition';
  }
  return order.items
    .map((it) => `${it.product_name || 'Item'}${it.pack_size ? ` (${it.pack_size})` : ''} × ${it.quantity}`)
    .join(', ');
};

export const DistributorOrdersScreen = () => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [orders, setOrders] = useState<DistributorOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<OrderStatusFilter>('ALL');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<InvoiceReceiptData | null>(null);

  const fetchOrders = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const data = await DistributorAPI.getOrders({
        distributor_id: user?.id,
        phone: user?.phone,
      });
      setOrders(Array.isArray(data) ? data : []);
      setPage(1);
    } catch (err) {
      console.warn('Orders fetch error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((ord) => {
      const s = (ord.status || '').toUpperCase();
      if (statusFilter === 'PENDING') {
        if (s !== 'PENDING_ADMIN_APPROVAL' && s !== 'PENDING' && s !== 'PLACED') return false;
      } else if (statusFilter === 'APPROVED') {
        if (s !== 'APPROVED' && s !== 'ADMIN_APPROVED') return false;
      } else if (statusFilter === 'BILLED') {
        if (s !== 'CONVERTED_TO_INVOICE' && s !== 'PAID' && s !== 'COMPLETED') return false;
      } else if (statusFilter === 'REJECTED') {
        if (s !== 'REJECTED') return false;
      }

      if (!q) return true;
      const itemsMatch = Array.isArray(ord.items)
        ? ord.items.some(
            (it) =>
              it.product_name?.toLowerCase().includes(q) ||
              it.pack_size?.toLowerCase().includes(q)
          )
        : false;
      return (
        ord.order_number?.toLowerCase().includes(q) ||
        ord.invoice_number?.toLowerCase().includes(q) ||
        itemsMatch
      );
    });
  }, [orders, searchQuery, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / PAGE_SIZE));
  const paginatedOrders = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredOrders.slice(start, start + PAGE_SIZE);
  }, [filteredOrders, page]);

  const getOrderTotal = (ord: DistributorOrder): number => {
    const direct = parseFloat(String(ord.total_estimated_value ?? ord.total_amount ?? 0)) || 0;
    if (direct > 0) return direct;
    if (Array.isArray(ord.items)) {
      return ord.items.reduce(
        (sum, it) => sum + (parseFloat(String(it.line_total ?? it.total ?? it.quantity * (it.unit_price || 0))) || 0),
        0
      );
    }
    return 0;
  };

  const buildOrderReceipt = async (ord: DistributorOrder): Promise<InvoiceReceiptData | null> => {
    if (!ord.invoice_number) return null;
    const inv = await DistributorAPI.getInvoiceByNumber(ord.invoice_number);
    const grandTotal = inv
      ? parseFloat(String(inv.grand_total ?? inv.total_amount ?? 0)) || getOrderTotal(ord)
      : getOrderTotal(ord);
    const subtotal = inv ? parseFloat(String(inv.subtotal ?? grandTotal)) || grandTotal : grandTotal;
    const discount = inv ? parseFloat(String(inv.discount_amount ?? 0)) || 0 : 0;
    const taxable = inv
      ? parseFloat(String(inv.taxable_amount ?? 0)) || Math.round((grandTotal / 1.18) * 100) / 100
      : Math.round((grandTotal / 1.18) * 100) / 100;
    const cgst = inv
      ? parseFloat(String(inv.cgst_amount ?? 0)) || Math.round(((grandTotal - taxable) / 2) * 100) / 100
      : Math.round(((grandTotal - taxable) / 2) * 100) / 100;
    const sgst = inv
      ? parseFloat(String(inv.sgst_amount ?? 0)) || Math.round(((grandTotal - taxable) / 2) * 100) / 100
      : Math.round(((grandTotal - taxable) / 2) * 100) / 100;

    const itemsSource = inv?.items && inv.items.length > 0
      ? inv.items.map((i) => {
          const q = parseInt(String(i.qty ?? i.quantity ?? 1), 10) || 1;
          const rate = parseFloat(String(i.unit_price ?? 0)) || 0;
          return {
            name: i.product_name || i.sku,
            sku: i.sku,
            batchNo: i.batch_number || '',
            hsn: '31021000',
            qty: q,
            unitPrice: rate,
            total: parseFloat(String(i.line_total ?? q * rate)) || 0,
          };
        })
      : (ord.items || []).map((it) => ({
          name: `${it.product_name}${it.pack_size ? ` (${it.pack_size})` : ''}`,
          hsn: '31021000',
          qty: it.quantity || 1,
          unitPrice: parseFloat(String(it.unit_price ?? 0)) || 0,
          total: parseFloat(String(it.line_total ?? it.total ?? it.quantity * (it.unit_price || 0))) || 0,
        }));

    return {
      invoiceNumber: ord.invoice_number,
      date: (inv?.created_at || ord.created_at)
        ? new Date(inv?.created_at || ord.created_at).toLocaleString('en-IN', {
            timeZone: 'Asia/Kolkata',
            dateStyle: 'medium',
            timeStyle: 'short',
          })
        : 'N/A',
      customerName: inv?.customer_name || ord.distributor_company || ord.distributor_name,
      customerPhone: inv?.customer_phone || ord.distributor_phone,
      customerVehicleNumber: inv?.customer_vehicle_number || undefined,
      customerGstin: inv?.customer_gstin || ord.distributor_gstin || undefined,
      customerAddress: inv?.customer_address || ord.distributor_address || undefined,
      shippingName: inv?.shipping_name || undefined,
      shippingGstin: inv?.shipping_gstin || undefined,
      shippingPhone: inv?.shipping_phone || undefined,
      shippingAddress: inv?.shipping_address || undefined,
      transporterName: inv?.transporter_name || undefined,
      vehicleNumber: inv?.vehicle_number,
      driverNumber: inv?.driver_number || undefined,
      operatorName: inv?.operator_name,
      depotLocation: inv?.location_name,
      paymentMethod: inv?.payment_method || 'B2B',
      paymentStatus: inv?.payment_status || 'PAID (100% SETTLED)',
      discount,
      items: itemsSource,
      subtotal,
      taxable,
      cgst,
      sgst,
      grandTotal,
    };
  };

  const handleViewInvoice = async (ord: DistributorOrder) => {
    if (!ord.invoice_number) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setViewingId(String(ord.id));
    try {
      const receipt = await buildOrderReceipt(ord);
      if (receipt) setActiveReceipt(receipt);
    } finally {
      setViewingId(null);
    }
  };

  const handleDownloadInvoice = async (ord: DistributorOrder) => {
    if (!ord.invoice_number) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setDownloadingId(String(ord.id));
    try {
      const receipt = await buildOrderReceipt(ord);
      if (receipt) await printOrShareReceipt(receipt);
    } finally {
      setDownloadingId(null);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.accent} />
        <Text style={styles.loadingText}>Loading Requisitions...</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Search & Status Filters */}
      <View style={[styles.controlsWrap, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <View style={[styles.searchBar, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <Ionicons name="search-outline" size={18} color={colors.textMuted} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Search order #, invoice #, or item..."
            placeholderTextColor={Colors.textMuted}
            value={searchQuery}
            onChangeText={(text) => {
              setSearchQuery(text);
              setPage(1);
            }}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity
              onPress={() => {
                setSearchQuery('');
                setPage(1);
              }}
            >
              <Ionicons name="close-circle" size={18} color={Colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {STATUS_FILTERS.map((f) => {
            const active = statusFilter === f.id;
            return (
              <TouchableOpacity
                key={f.id}
                style={[styles.filterPill, active && styles.filterPillActive]}
                onPress={() => {
                  Haptics.selectionAsync();
                  setStatusFilter(f.id);
                  setPage(1);
                }}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={paginatedOrders}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchOrders(true)}
            tintColor={Colors.accent}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="document-text-outline" size={44} color={Colors.textMuted} />
            <Text style={styles.emptyTitle}>No Requisitions Found</Text>
            <Text style={styles.emptySubtitle}>
              Place a wholesale order from the Catalog tab.
            </Text>
          </View>
        }
        ListFooterComponent={
          filteredOrders.length > PAGE_SIZE ? (
            <View style={styles.paginationBar}>
              <TouchableOpacity
                style={[styles.pageBtn, page === 1 && styles.pageBtnDisabled]}
                disabled={page === 1}
                onPress={() => setPage((p) => Math.max(1, p - 1))}
              >
                <Ionicons name="chevron-back" size={16} color={page === 1 ? Colors.textMuted : Colors.primary} />
                <Text style={[styles.pageBtnText, page === 1 && { color: Colors.textMuted }]}>
                  Prev
                </Text>
              </TouchableOpacity>

              <Text style={styles.pageInfo}>
                Page {page} of {totalPages}
              </Text>

              <TouchableOpacity
                style={[styles.pageBtn, page === totalPages && styles.pageBtnDisabled]}
                disabled={page === totalPages}
                onPress={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                <Text style={[styles.pageBtnText, page === totalPages && { color: Colors.textMuted }]}>
                  Next
                </Text>
                <Ionicons name="chevron-forward" size={16} color={page === totalPages ? Colors.textMuted : Colors.primary} />
              </TouchableOpacity>
            </View>
          ) : undefined
        }
        renderItem={({ item }) => {
          const badge = getStatusStyle(item.status);
          const total = getOrderTotal(item);
          const dateStr = item.created_at
            ? new Date(item.created_at).toLocaleString('en-IN', {
                timeZone: 'Asia/Kolkata',
                day: '2-digit',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })
            : 'Recent';
          const isApproved = (item.status || '').toUpperCase() === 'APPROVED';
          const hasInvoice =
            Boolean(item.invoice_number) &&
            item.invoice_number !== 'Pending Billing' &&
            item.invoice_number !== 'Pending Dispatch';
          const invoiceRef = hasInvoice
            ? item.invoice_number!
            : isApproved
            ? 'Awaiting POS Bill'
            : 'Pending Approval';
          const isDownloading = downloadingId === String(item.id);

          return (
            <View style={[styles.orderCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {/* Header: Order ID + Date & Status */}
              <View style={styles.orderHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.orderNumber}>
                    {item.order_number || `ORD-${item.id}`}
                  </Text>
                  <Text style={styles.orderDate}>{dateStr}</Text>
                </View>
                <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                  <Text style={[styles.badgeText, { color: badge.text }]}>
                    {badge.label}
                  </Text>
                </View>
              </View>

              {/* Items & Packaging */}
              <Text style={[styles.itemsText, { color: colors.text }]} numberOfLines={2}>
                {formatItemsSummary(item)}
              </Text>

              {/* Footer: Estimated Value & Invoice Reference */}
              <View style={[styles.footerRow, { borderTopColor: colors.border }]}>
                <View>
                  <Text style={[styles.metaLabel, { color: colors.textSecondary }]}>Estimated Value</Text>
                  <Text style={[styles.amountText, { color: colors.primary }]}>
                    ₹{total.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </Text>
                </View>

                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.metaLabel}>Invoice Reference</Text>
                  <Text
                    style={[
                      styles.invoiceRefText,
                      !hasInvoice && styles.invoiceRefMuted,
                    ]}
                  >
                    {invoiceRef}
                  </Text>
                </View>
              </View>

              {hasInvoice && (
                <View style={styles.invoiceActionsRow}>
                  <TouchableOpacity
                    style={[styles.viewInvoiceBtn, { borderColor: colors.border, backgroundColor: colors.background }]}
                    onPress={() => handleViewInvoice(item)}
                    disabled={viewingId === String(item.id) || isDownloading}
                    activeOpacity={0.85}
                  >
                    {viewingId === String(item.id) ? (
                      <ActivityIndicator size="small" color={colors.accent} />
                    ) : (
                      <>
                        <Ionicons name="document-text-outline" size={16} color={colors.accent} />
                        <Text style={[styles.viewInvoiceBtnText, { color: colors.accent }]}>View Invoice</Text>
                      </>
                    )}
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.downloadBtn, { flex: 1 }]}
                    onPress={() => handleDownloadInvoice(item)}
                    disabled={isDownloading || viewingId === String(item.id)}
                    activeOpacity={0.85}
                  >
                    {isDownloading ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Ionicons name="download-outline" size={16} color="#FFFFFF" />
                        <Text style={styles.downloadBtnText}>Download PDF</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              )}
            </View>
          );
        }}
      />

      <InvoiceModal
        visible={Boolean(activeReceipt)}
        onClose={() => setActiveReceipt(null)}
        invoice={activeReceipt}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  controlsWrap: {
    backgroundColor: Colors.surface,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    gap: 10,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: Colors.text,
  },
  filterRow: {
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  filterPillActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  filterTextActive: {
    color: '#FFFFFF',
  },
  listContent: {
    padding: 16,
    gap: 12,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  loadingText: {
    marginTop: 10,
    color: Colors.textSecondary,
    fontSize: 14,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 6,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.primary,
    marginTop: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  orderCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  orderNumber: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.accent,
  },
  orderDate: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 2,
  },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
    maxWidth: '52%',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  itemsText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text,
    lineHeight: 18,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  metaLabel: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  amountText: {
    fontSize: 16,
    fontWeight: '900',
    color: Colors.primary,
    marginTop: 2,
  },
  invoiceRefText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
    marginTop: 2,
  },
  invoiceRefMuted: {
    color: Colors.textMuted,
    fontWeight: '500',
    fontStyle: 'italic',
  },
  invoiceActionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  viewInvoiceBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  viewInvoiceBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  downloadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.accent,
    paddingVertical: 10,
    borderRadius: 10,
  },
  downloadBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  paginationBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    marginTop: 4,
  },
  pageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: Colors.background,
  },
  pageBtnDisabled: {
    opacity: 0.5,
  },
  pageBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },
  pageInfo: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
});
