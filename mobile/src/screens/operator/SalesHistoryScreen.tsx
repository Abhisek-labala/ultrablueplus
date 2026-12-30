import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
} from 'react-native';
import { Colors } from '../../theme/colors';
import { useTheme } from '../../context/ThemeContext';
import { OperatorAPI, Invoice } from '../../api';
import { Ionicons } from '@expo/vector-icons';
import {
  printReceiptDirect,
  printOrShareReceipt,
  shareViaWhatsAppDirect,
  InvoiceReceiptData,
} from '../../utils/receiptGenerator';
import { InvoiceModal } from '../../components/InvoiceModal';
import * as Haptics from 'expo-haptics';

const PAGE_SIZE = 10;

export const SalesHistoryScreen = () => {
  const { colors } = useTheme();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(1);
  const [selectedReceipt, setSelectedReceipt] = useState<InvoiceReceiptData | null>(null);

  const fetchInvoices = async () => {
    try {
      const data = await OperatorAPI.getInvoices();
      setInvoices(Array.isArray(data) ? data : []);
      setPage(1);
    } catch (err) {
      console.warn('Invoices fetch error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchInvoices();
  }, []);

  const buildReceiptData = (inv: Invoice): InvoiceReceiptData => {
    const grandTotal = parseFloat(String(inv.grand_total ?? inv.total_amount ?? 0)) || 0;
    const subtotal = parseFloat(String(inv.subtotal ?? grandTotal)) || 0;
    const discount = parseFloat(String(inv.discount_amount ?? 0)) || 0;
    const taxable =
      parseFloat(String(inv.taxable_amount ?? 0)) ||
      Math.round((grandTotal / 1.18) * 100) / 100;
    const cgst =
      parseFloat(String(inv.cgst_amount ?? 0)) ||
      Math.round(((grandTotal - taxable) / 2) * 100) / 100;
    const sgst =
      parseFloat(String(inv.sgst_amount ?? 0)) ||
      Math.round(((grandTotal - taxable) / 2) * 100) / 100;

    return {
      invoiceNumber: inv.invoice_number,
      date: inv.created_at
        ? new Date(inv.created_at).toLocaleString('en-IN', {
            timeZone: 'Asia/Kolkata',
            dateStyle: 'medium',
            timeStyle: 'short',
          })
        : 'N/A',
      customerName: inv.customer_name || 'Counter Customer',
      customerPhone: inv.customer_phone || '',
      customerVehicleNumber: inv.customer_vehicle_number || undefined,
      customerGstin: inv.customer_gstin || undefined,
      customerAddress: inv.customer_address || undefined,
      shippingName: inv.shipping_name || undefined,
      shippingGstin: inv.shipping_gstin || undefined,
      shippingPhone: inv.shipping_phone || undefined,
      shippingAddress: inv.shipping_address || undefined,
      transporterName: inv.transporter_name || undefined,
      vehicleNumber: inv.vehicle_number,
      driverNumber: inv.driver_number || undefined,
      operatorName: inv.operator_name,
      depotLocation: inv.location_name,
      paymentMethod: inv.payment_method || 'CASH',
      paymentStatus:
        inv.payment_status ||
        ((inv.payment_method || '').toLowerCase().includes('credit')
          ? 'CREDIT (30 DAYS)'
          : 'PAID (100% SETTLED)'),
      discount,
      items: (inv.items || []).map((i) => {
        const itemQty = parseInt(String(i.qty ?? i.quantity ?? 1), 10) || 1;
        const unitPrice = parseFloat(String(i.unit_price ?? 0)) || 0;
        const totalLine = parseFloat(String(i.line_total ?? itemQty * unitPrice)) || 0;
        return {
          name: i.product_name || i.sku,
          sku: i.sku,
          batchNo: i.batch_number || '',
          hsn: '31021000',
          qty: itemQty,
          unitPrice,
          total: totalLine,
        };
      }),
      subtotal,
      taxable,
      cgst,
      sgst,
      grandTotal,
    };
  };

  const handlePrint = async (inv: Invoice) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await printReceiptDirect(buildReceiptData(inv));
  };

  const handleSend = async (inv: Invoice) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await shareViaWhatsAppDirect(buildReceiptData(inv));
  };

  const handleDownload = async (inv: Invoice) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await printOrShareReceipt(buildReceiptData(inv));
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return invoices;
    return invoices.filter(
      (i) =>
        i.customer_name?.toLowerCase().includes(q) ||
        i.customer_phone?.toLowerCase().includes(q) ||
        i.customer_gstin?.toLowerCase().includes(q) ||
        i.transporter_name?.toLowerCase().includes(q) ||
        i.shipping_name?.toLowerCase().includes(q) ||
        i.vehicle_number?.toLowerCase().includes(q) ||
        i.invoice_number?.toLowerCase().includes(q)
    );
  }, [invoices, search]);

  const totalSalesAmount = useMemo(
    () =>
      filtered.reduce(
        (sum, inv) => sum + (parseFloat(String(inv.grand_total ?? inv.total_amount ?? 0)) || 0),
        0
      ),
    [filtered]
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginatedInvoices = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading Sales Slips...</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Vyapar-style Top Summary Strip */}
      <View style={[styles.summaryStrip, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.summaryCol}>
          <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Total Sales</Text>
          <Text style={[styles.summaryValue, { color: colors.primary }]}>
            ₹{totalSalesAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </Text>
        </View>
        <View style={[styles.summaryDivider, { backgroundColor: colors.border }]} />
        <View style={styles.summaryCol}>
          <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Sales Slips</Text>
          <Text style={[styles.summaryCount, { color: colors.accent }]}>{filtered.length}</Text>
        </View>
      </View>

      {/* Search Bar */}
      <View style={[styles.searchWrapper, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Ionicons name="search-outline" size={18} color={colors.textMuted} />
        <TextInput
          style={[styles.searchInput, { color: colors.text }]}
          placeholder="Search party, phone, vehicle, or invoice #"
          placeholderTextColor={Colors.textMuted}
          value={search}
          onChangeText={(text) => {
            setSearch(text);
            setPage(1);
          }}
        />
        {search.length > 0 && (
          <TouchableOpacity
            onPress={() => {
              setSearch('');
              setPage(1);
            }}
          >
            <Ionicons name="close-circle" size={18} color={Colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      <FlatList
        data={paginatedInvoices}
        keyExtractor={(item) => String(item.id || item.invoice_number)}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchInvoices();
            }}
            tintColor={Colors.accent}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="receipt-outline" size={46} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>No Sales Slips Found</Text>
            <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
              Create your first invoice from the POS Billing tab.
            </Text>
          </View>
        }
        ListFooterComponent={
          filtered.length > PAGE_SIZE ? (
            <View style={[styles.paginationBar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <TouchableOpacity
                style={[styles.pageBtn, { backgroundColor: colors.background }, page === 1 && styles.pageBtnDisabled]}
                disabled={page === 1}
                onPress={() => setPage((p) => Math.max(1, p - 1))}
              >
                <Ionicons name="chevron-back" size={16} color={page === 1 ? colors.textMuted : colors.primary} />
                <Text style={[styles.pageBtnText, { color: colors.primary }, page === 1 && { color: colors.textMuted }]}>
                  Prev
                </Text>
              </TouchableOpacity>

              <Text style={[styles.pageInfo, { color: colors.textSecondary }]}>
                Page {page} of {totalPages}
              </Text>

              <TouchableOpacity
                style={[styles.pageBtn, { backgroundColor: colors.background }, page === totalPages && styles.pageBtnDisabled]}
                disabled={page === totalPages}
                onPress={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                <Text style={[styles.pageBtnText, { color: colors.primary }, page === totalPages && { color: colors.textMuted }]}>
                  Next
                </Text>
                <Ionicons name="chevron-forward" size={16} color={page === totalPages ? colors.textMuted : colors.primary} />
              </TouchableOpacity>
            </View>
          ) : undefined
        }
        renderItem={({ item }) => {
          const amount = parseFloat(String(item.grand_total ?? item.total_amount ?? 0)) || 0;
          const dateStr = item.created_at
            ? new Date(item.created_at).toLocaleString('en-IN', {
                timeZone: 'Asia/Kolkata',
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              })
            : 'Recent';
          const payMode = (item.payment_method || 'CASH').toUpperCase();
          const isCredit = payMode.includes('CREDIT');

          return (
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {/* Header: Party Name + Invoice # & Date */}
              <View style={styles.cardHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.partyName, { color: colors.text }]} numberOfLines={1}>
                    {item.customer_name || 'Counter Customer'}
                  </Text>
                  <Text style={[styles.subMeta, { color: colors.textSecondary }]} numberOfLines={1}>
                    {item.customer_phone || 'No phone'}
                    {item.vehicle_number ? `  •  ${item.vehicle_number}` : ''}
                    {item.customer_gstin ? `  •  GST: ${item.customer_gstin}` : ''}
                  </Text>
                </View>

                <View style={styles.rightHeader}>
                  <View style={[styles.invBadge, { backgroundColor: colors.accentLight }]}>
                    <Text style={[styles.invBadgeText, { color: colors.accent }]}>{item.invoice_number}</Text>
                  </View>
                  <Text style={[styles.dateText, { color: colors.textMuted }]}>{dateStr}</Text>
                </View>
              </View>

              {/* Amount & Payment Mode */}
              <View style={[styles.amountRow, { borderTopColor: colors.border }]}>
                <View
                  style={[
                    styles.payPill,
                    isCredit ? styles.payPillCredit : styles.payPillPaid,
                  ]}
                >
                  <Text
                    style={[
                      styles.payPillText,
                      isCredit ? styles.payTextCredit : styles.payTextPaid,
                    ]}
                  >
                    {payMode}
                  </Text>
                </View>

                <View style={styles.totalWrap}>
                  <Text style={[styles.totalLabel, { color: colors.textSecondary }]}>Total</Text>
                  <Text style={[styles.totalAmount, { color: colors.primary }]}>
                    ₹{amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </Text>
                </View>
              </View>

              {/* Clear Vyapar-style Action Bar: View | Print | Send | PDF */}
              <View style={styles.actionsRow}>
                <TouchableOpacity
                  style={[styles.actionBtn, styles.printBtn, { backgroundColor: colors.background, borderColor: colors.border }]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setSelectedReceipt(buildReceiptData(item));
                  }}
                  activeOpacity={0.8}
                >
                  <Ionicons name="document-text-outline" size={15} color={colors.accent} />
                  <Text style={[styles.actionText, { color: colors.accent }]}>View</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.actionBtn, styles.printBtn, { backgroundColor: colors.background, borderColor: colors.border }]}
                  onPress={() => handlePrint(item)}
                  activeOpacity={0.8}
                >
                  <Ionicons name="print-outline" size={15} color={colors.primary} />
                  <Text style={[styles.actionText, { color: colors.primary }]}>Print</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.actionBtn, styles.sendBtn]}
                  onPress={() => handleSend(item)}
                  activeOpacity={0.8}
                >
                  <Ionicons name="logo-whatsapp" size={15} color="#15803D" />
                  <Text style={[styles.actionText, { color: '#15803D' }]}>Send</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.actionBtn, styles.downloadBtn]}
                  onPress={() => handleDownload(item)}
                  activeOpacity={0.8}
                >
                  <Ionicons name="download-outline" size={15} color="#FFFFFF" />
                  <Text style={[styles.actionText, { color: '#FFFFFF' }]}>PDF</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
      />

      <InvoiceModal
        visible={Boolean(selectedReceipt)}
        onClose={() => setSelectedReceipt(null)}
        invoice={selectedReceipt}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    paddingHorizontal: 14,
    paddingTop: 14,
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
  summaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 12,
  },
  summaryCol: {
    flex: 1,
  },
  summaryLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  summaryValue: {
    fontSize: 18,
    fontWeight: '900',
    color: Colors.primary,
    marginTop: 2,
  },
  summaryCount: {
    fontSize: 18,
    fontWeight: '900',
    color: Colors.accent,
    marginTop: 2,
  },
  summaryDivider: {
    width: 1,
    height: 30,
    backgroundColor: Colors.border,
    marginHorizontal: 14,
  },
  searchWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.surface,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: Colors.text,
  },
  listContent: {
    paddingBottom: 24,
    gap: 12,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 56,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
  },
  emptySub: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  partyName: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.text,
  },
  subMeta: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  rightHeader: {
    alignItems: 'flex-end',
    gap: 3,
  },
  invBadge: {
    backgroundColor: Colors.accentLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  invBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.accent,
  },
  dateText: {
    fontSize: 11,
    color: Colors.textMuted,
  },
  amountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  payPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  payPillPaid: {
    backgroundColor: Colors.successLight,
  },
  payPillCredit: {
    backgroundColor: Colors.warningLight,
  },
  payPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  payTextPaid: {
    color: Colors.success,
  },
  payTextCredit: {
    color: Colors.warning,
  },
  totalWrap: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  totalLabel: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  totalAmount: {
    fontSize: 17,
    fontWeight: '900',
    color: Colors.primary,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    borderRadius: 10,
  },
  printBtn: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  sendBtn: {
    backgroundColor: '#DCFCE7',
  },
  downloadBtn: {
    backgroundColor: Colors.accent,
  },
  actionText: {
    fontSize: 12,
    fontWeight: '700',
  },
  paginationBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    marginTop: 4,
  },
  pageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  pageBtnDisabled: {
    opacity: 0.5,
  },
  pageBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  pageInfo: {
    fontSize: 12,
    fontWeight: '700',
  },
});
