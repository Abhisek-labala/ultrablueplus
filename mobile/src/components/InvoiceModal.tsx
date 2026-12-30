import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COMPANY_INFO, numberToWords } from '../config/companyInfo';
import { DEFAULT_API_URL } from '../config/constants';
import { useTheme } from '../context/ThemeContext';
import {
  InvoiceReceiptData,
  printOrShareReceipt,
  printReceiptDirect,
  resolveInvoiceAssetUrl,
  shareViaWhatsAppDirect,
  syncCompanyInfo,
} from '../utils/receiptGenerator';

interface InvoiceModalProps {
  visible: boolean;
  onClose: () => void;
  invoice: InvoiceReceiptData | null;
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({ visible, onClose, invoice }) => {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const [serverOrigin, setServerOrigin] = useState(() => DEFAULT_API_URL.replace(/\/api\/?$/, ''));
  const [footerBannerUrl, setFooterBannerUrl] = useState(() =>
    resolveInvoiceAssetUrl(COMPANY_INFO.invoiceFooterImage, DEFAULT_API_URL.replace(/\/api\/?$/, ''))
  );
  const [busyAction, setBusyAction] = useState<'print' | 'pdf' | 'whatsapp' | null>(null);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    syncCompanyInfo().then((origin) => {
      if (!active) return;
      setServerOrigin(origin);
      setFooterBannerUrl(resolveInvoiceAssetUrl(COMPANY_INFO.invoiceFooterImage, origin));
    });
    return () => {
      active = false;
    };
  }, [visible]);

  if (!invoice) return null;

  const rawBreakdown = invoice.taxable + invoice.cgst + invoice.sgst;
  const roundOff = Math.round((invoice.grandTotal - rawBreakdown) * 100) / 100;
  const defaultHalfGst = (Number(COMPANY_INFO.defaultGstRate) || 18) / 2;
  const cgstPct =
    invoice.taxable > 0 ? Math.round((invoice.cgst / invoice.taxable) * 1000) / 10 : defaultHalfGst;
  const sgstPct =
    invoice.taxable > 0 ? Math.round((invoice.sgst / invoice.taxable) * 1000) / 10 : defaultHalfGst;

  const handlePrint = async () => {
    setBusyAction('print');
    try {
      await printReceiptDirect(invoice);
    } finally {
      setBusyAction(null);
    }
  };

  const handlePdf = async () => {
    setBusyAction('pdf');
    try {
      await printOrShareReceipt(invoice);
    } finally {
      setBusyAction(null);
    }
  };

  const handleWhatsApp = async () => {
    setBusyAction('whatsapp');
    try {
      await shareViaWhatsAppDirect(invoice);
    } finally {
      setBusyAction(null);
    }
  };

  const resolvedFooterSrc =
    footerBannerUrl || resolveInvoiceAssetUrl(COMPANY_INFO.invoiceFooterImage, serverOrigin);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              paddingTop: Math.max(insets.top, 12),
              paddingBottom: Math.max(insets.bottom, 12),
            },
          ]}
        >
          {/* Top Modal Header */}
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <View style={styles.modalHeaderLeft}>
              <View style={styles.modalIconBox}>
                <Ionicons name="document-text-outline" size={18} color="#0056D2" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.modalTitle, { color: colors.text }]} numberOfLines={1}>
                  Tax Invoice #{invoice.invoiceNumber}
                </Text>
                <Text style={[styles.modalSub, { color: colors.textSecondary }]} numberOfLines={1}>
                  GST Tax Invoice &amp; ISO 22241 Verification Slip
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Ionicons name="close" size={24} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Scrollable White Invoice Sheet */}
          <ScrollView
            style={styles.scrollArea}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.invoiceCard}>
              {/* Single-Row Header: Left Logo + Small Company Info | Right GST Details */}
              <View style={styles.companyHeaderRow}>
                <View style={styles.companyHeaderLeft}>
                  <Image
                    source={require('../../assets/images/ultrablue_brand_logo.png')}
                    style={styles.brandLogoImg}
                    resizeMode="stretch"
                  />
                  <Text style={styles.companyNameGreen}>{COMPANY_INFO.name}</Text>
                </View>

                <View style={styles.statutoryBox}>
                  <Text style={styles.statutoryLine}>
                    GSTIN: <Text style={styles.statutoryGstin}>{COMPANY_INFO.gstin}</Text>
                  </Text>
                  {!!COMPANY_INFO.supportPhone && (
                    <Text style={styles.statutoryMeta}>Helpline: {COMPANY_INFO.supportPhone}</Text>
                  )}
                  {!!COMPANY_INFO.email && (
                    <Text style={styles.statutoryMeta}>Email: {COMPANY_INFO.email}</Text>
                  )}
                  {!!COMPANY_INFO.portalUrl && (
                    <Text style={styles.statutoryMeta}>
                      Website: {COMPANY_INFO.portalUrl.replace(/^https?:\/\//i, '').replace(/\/$/, '')}
                    </Text>
                  )}
                </View>
              </View>

              {/* Blue Title & Original For Recipient Band */}
              <View style={styles.stampBand}>
                <Text style={styles.stampTitle}>TAX INVOICE &amp; DISPENSING SLIP</Text>
                <View style={styles.stampBadge}>
                  <Ionicons name="checkmark" size={11} color="#0056D2" />
                  <Text style={styles.stampBadgeText}>ORIGINAL FOR RECIPIENT</Text>
                </View>
              </View>

              {/* Invoice & Dispensing Info */}
              <View style={styles.infoPanel}>
                <Text style={styles.panelTitle}>INVOICE &amp; DISPENSING INFO</Text>
                <InfoRow label="Invoice No:" value={invoice.invoiceNumber} valueStyle={styles.monoBlue} />
                <InfoRow label="Date & Time:" value={invoice.date} />
                {!!invoice.depotLocation && <InfoRow label="Depot / Hub:" value={invoice.depotLocation} />}
                <InfoRow label="GSTIN:" value={COMPANY_INFO.gstin} valueStyle={styles.monoBlue} />
                <InfoRow label="Address:" value="Basudevpur, Bhadrak, Odisha, 756125" />
              </View>

              {/* Billed To / Recipient Details */}
              <View style={styles.infoPanel}>
                <Text style={styles.panelTitle}>BILLED TO / RECIPIENT DETAILS</Text>
                <InfoRow label="Customer Name:" value={invoice.customerName || 'Valued Customer'} />
                {!!invoice.customerPhone && <InfoRow label="Mobile / Phone:" value={invoice.customerPhone} />}
                {!!invoice.customerVehicleNumber &&
                  !/^(counter sale|direct counter sale)$/i.test(invoice.customerVehicleNumber.trim()) && (
                    <InfoRow
                      label="Vehicle No:"
                      value={invoice.customerVehicleNumber.trim().toUpperCase()}
                      valueStyle={styles.monoBlue}
                    />
                  )}
                {!!invoice.customerGstin && (
                  <InfoRow
                    label="GSTIN:"
                    value={invoice.customerGstin.toUpperCase()}
                    valueStyle={styles.monoBlue}
                  />
                )}
                {!!invoice.customerAddress && (
                  <InfoRow label="Billing Address:" value={invoice.customerAddress} />
                )}
                <InfoRow
                  label="Payment Mode:"
                  value={invoice.paymentMethod}
                  valueStyle={{ color: '#059669', fontWeight: '700' }}
                />
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Payment Status:</Text>
                  <View style={styles.paidPill}>
                    <Text style={styles.paidPillText}>
                      {invoice.paymentStatus || 'PAID (100% SETTLED)'}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Transporter Details */}
              {(() => {
                const rawVeh = String(invoice.vehicleNumber || '').trim();
                const cleanVeh = /^(counter sale|direct counter sale)$/i.test(rawVeh) ? '' : rawVeh;
                if (!invoice.transporterName && !cleanVeh && !invoice.driverNumber) return null;
                return (
                  <View style={styles.infoPanel}>
                    <Text style={styles.panelTitle}>TRANSPORTER DETAILS</Text>
                    {!!invoice.transporterName && (
                      <InfoRow label="Transporter Name:" value={invoice.transporterName} />
                    )}
                    {!!cleanVeh && (
                      <InfoRow
                        label="Vehicle Number:"
                        value={cleanVeh.toUpperCase()}
                        valueStyle={styles.monoBlue}
                      />
                    )}
                    {!!invoice.driverNumber && (
                      <InfoRow label="Driver Number:" value={invoice.driverNumber} />
                    )}
                  </View>
                );
              })()}

              {/* Shipping Details */}
              {Boolean(
                invoice.shippingName ||
                  invoice.shippingGstin ||
                  invoice.shippingPhone ||
                  invoice.shippingAddress
              ) && (
                <View style={styles.infoPanel}>
                  <Text style={styles.panelTitle}>SHIPPING DETAILS</Text>
                  {!!invoice.shippingName && <InfoRow label="Name:" value={invoice.shippingName} />}
                  {!!invoice.shippingGstin && (
                    <InfoRow
                      label="GSTIN:"
                      value={invoice.shippingGstin.toUpperCase()}
                      valueStyle={styles.monoBlue}
                    />
                  )}
                  {!!invoice.shippingPhone && (
                    <InfoRow label="Phone No:" value={invoice.shippingPhone} />
                  )}
                  {!!invoice.shippingAddress && (
                    <InfoRow label="Shipping Address:" value={invoice.shippingAddress} />
                  )}
                </View>
              )}

              {/* Items Table */}
              <View style={styles.tableWrap}>
                <View style={styles.tableHead}>
                  <Text style={[styles.th, { width: 22 }]}>#</Text>
                  <Text style={[styles.th, { flex: 1 }]}>Description</Text>
                  <Text style={[styles.th, { width: 34, textAlign: 'center' }]}>Qty</Text>
                  <Text style={[styles.th, { width: 66, textAlign: 'right' }]}>Rate</Text>
                  <Text style={[styles.th, { width: 76, textAlign: 'right' }]}>Total</Text>
                </View>
                {invoice.items.map((item, idx) => (
                  <View
                    key={`${item.sku || item.name}-${idx}`}
                    style={[styles.tableRow, idx % 2 === 1 && styles.tableRowAlt]}
                  >
                    <Text style={[styles.tdMuted, { width: 22 }]}>{idx + 1}</Text>
                    <View style={{ flex: 1, paddingRight: 4 }}>
                      <Text style={styles.tdTitle}>{item.name}</Text>
                      <Text style={styles.tdHsn}>HSN: {item.hsn || COMPANY_INFO.defaultHsn || '31021000'}</Text>
                    </View>
                    <Text style={[styles.tdQty, { width: 34, textAlign: 'center' }]}>{item.qty}</Text>
                    <Text style={[styles.tdText, { width: 66, textAlign: 'right' }]}>
                      ₹{item.unitPrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </Text>
                    <Text style={[styles.tdBold, { width: 76, textAlign: 'right' }]}>
                      ₹{item.total.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </Text>
                  </View>
                ))}
              </View>

              {/* Amount in Words */}
              <Text style={styles.wordsLabel}>Invoice Amount (in words):</Text>
              <View style={styles.wordsBox}>
                <Text style={styles.wordsText}>{numberToWords(invoice.grandTotal)}</Text>
              </View>

              {/* Ayush Green Energy Certification Badge */}
              <View style={styles.certCard}>
                <Image
                  source={require('../../assets/images/ayush_green_energy_logo.jpg')}
                  style={styles.certLogo}
                  resizeMode="contain"
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.certTitle}>{COMPANY_INFO.manufacturer}</Text>
                  <Text style={styles.certSub}>
                    Manufacturer of Genuine DEF • ISO 22241 &amp; BIS Certified AUS 32 Fleet Solution
                  </Text>
                </View>
              </View>

              {/* Tax Summary & Grand Total */}
              <View style={styles.taxSummaryBox}>
                <TaxRow label="Gross Subtotal:" value={`₹ ${invoice.subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} />
                {!!invoice.discount && invoice.discount > 0 && (
                  <TaxRow
                    label="Counter Discount:"
                    value={`- ₹ ${invoice.discount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                    valueColor="#16A34A"
                  />
                )}
                <TaxRow
                  label="Total Taxable Value:"
                  value={`₹ ${invoice.taxable.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                  dashedTop
                />
                <TaxRow
                  label={`Central GST (CGST @ ${cgstPct}%):`}
                  value={`₹ ${invoice.cgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                />
                <TaxRow
                  label={`State GST (SGST @ ${sgstPct}%):`}
                  value={`₹ ${invoice.sgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                />
                {Math.abs(roundOff) > 0.001 && (
                  <TaxRow
                    label="Round Off:"
                    value={roundOff >= 0 ? `+ ₹ ${roundOff.toFixed(2)}` : `- ₹ ${Math.abs(roundOff).toFixed(2)}`}
                    valueColor={roundOff >= 0 ? '#16A34A' : '#D97706'}
                  />
                )}

                <View style={styles.grandTotalBand}>
                  <Text style={styles.grandTotalLabel}>GRAND TOTAL (INR):</Text>
                  <Text style={styles.grandTotalVal}>
                    ₹ {invoice.grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </Text>
                </View>
              </View>

              {/* Statutory Declaration & Signatory */}
              <View style={styles.footerRow}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={styles.declarationText}>
                    <Text style={{ fontWeight: '700' }}>Statutory Declaration:</Text> We declare that this invoice
                    shows actual price of the goods described and all particulars are true and correct.
                  </Text>
                  <Text style={styles.verifiedFooterText}>
                    Computer-generated tax invoice verified by {COMPANY_INFO.name} billing engine.
                  </Text>
                </View>
                <View style={styles.signatoryBox}>
                  <Text style={styles.signatoryName}>{invoice.operatorName || COMPANY_INFO.name}</Text>
                  <Text style={styles.signatoryRole}>
                    {invoice.operatorName ? `Billing Executive • ${COMPANY_INFO.name}` : COMPANY_INFO.name}
                  </Text>
                  <View style={styles.signLine}>
                    <Text style={styles.signLabel}>Authorized Signatory</Text>
                  </View>
                </View>
              </View>

              {/* Admin-Configured Promo Footer Banner */}
              {!!resolvedFooterSrc && (() => {
                const widthPct = Math.min(100, Math.max(20, Number(COMPANY_INFO.invoiceFooterWidth ?? 100) || 100));
                const maxH = Math.min(240, Math.max(40, Number(COMPANY_INFO.invoiceFooterHeight ?? 120) || 120));
                const align = ['left', 'center', 'right'].includes(String(COMPANY_INFO.invoiceFooterAlign || 'center').toLowerCase())
                  ? String(COMPANY_INFO.invoiceFooterAlign || 'center').toLowerCase()
                  : 'center';
                const alignItems = align === 'left' ? 'flex-start' : (align === 'right' ? 'flex-end' : 'center');
                return (
                  <View style={[styles.promoBannerBox, { alignItems }]}>
                    <Image
                      source={{ uri: resolvedFooterSrc }}
                      style={[styles.promoBannerImg, { width: `${widthPct}%` as any, maxHeight: maxH }]}
                      resizeMode="contain"
                    />
                  </View>
                );
              })()}
            </View>
          </ScrollView>

          {/* Sticky Action Footer */}
          <View style={[styles.actionsFooter, { borderTopColor: colors.border }]}>
            <TouchableOpacity
              style={[styles.actionBtn, styles.waBtn]}
              onPress={handleWhatsApp}
              disabled={busyAction !== null}
              activeOpacity={0.85}
            >
              {busyAction === 'whatsapp' ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="logo-whatsapp" size={16} color="#FFFFFF" />
                  <Text style={styles.actionBtnWhiteText}>WhatsApp</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionBtn, styles.printBtn]}
              onPress={handlePrint}
              disabled={busyAction !== null}
              activeOpacity={0.85}
            >
              {busyAction === 'print' ? (
                <ActivityIndicator size="small" color="#0F172A" />
              ) : (
                <>
                  <Ionicons name="print-outline" size={16} color="#0F172A" />
                  <Text style={styles.actionBtnDarkText}>Print</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionBtn, styles.pdfBtn]}
              onPress={handlePdf}
              disabled={busyAction !== null}
              activeOpacity={0.85}
            >
              {busyAction === 'pdf' ? (
                <ActivityIndicator size="small" color="#0F172A" />
              ) : (
                <>
                  <Ionicons name="download-outline" size={16} color="#0F172A" />
                  <Text style={styles.actionBtnDarkText}>PDF</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const InfoRow: React.FC<{ label: string; value: string; valueStyle?: object }> = ({
  label,
  value,
  valueStyle,
}) => (
  <View style={styles.infoRow}>
    <Text style={styles.infoLabel}>{label}</Text>
    <Text style={[styles.infoValue, valueStyle]}>{value}</Text>
  </View>
);

const TaxRow: React.FC<{ label: string; value: string; valueColor?: string; dashedTop?: boolean }> = ({
  label,
  value,
  valueColor,
  dashedTop,
}) => (
  <View style={[styles.taxRow, dashedTop && styles.taxRowDashed]}>
    <Text style={styles.taxLabel}>{label}</Text>
    <Text style={[styles.taxValue, valueColor ? { color: valueColor } : null]}>{value}</Text>
  </View>
);

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
  },
  sheet: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  modalHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  modalIconBox: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  modalSub: {
    fontSize: 11,
  },
  closeBtn: {
    padding: 4,
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    padding: 12,
  },
  invoiceCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#0056D2',
    padding: 14,
    gap: 10,
  },
  companyHeaderRow: {
    flexDirection: 'column',
    alignItems: 'stretch',
    borderBottomWidth: 2,
    borderBottomColor: '#0056D2',
    paddingBottom: 10,
    gap: 8,
  },
  companyHeaderLeft: {
    width: '100%',
    alignItems: 'flex-start',
    gap: 2,
  },
  brandLogoImg: {
    width: '100%',
    height: 44,
  },
  companyNameGreen: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#15803D',
    letterSpacing: -0.2,
    marginTop: 2,
  },
  statutoryBox: {
    width: '100%',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: 'flex-start',
    gap: 2,
  },
  statutoryLine: {
    fontSize: 10,
    color: '#475569',
    textAlign: 'left',
  },
  statutoryGstin: {
    fontWeight: '800',
    color: '#0056D2',
  },
  statutoryMeta: {
    fontSize: 8.5,
    color: '#64748B',
    textAlign: 'left',
  },
  stampBand: {
    backgroundColor: '#0056D2',
    borderRadius: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  stampTitle: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  stampBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  stampBadgeText: {
    color: '#0056D2',
    fontSize: 9.5,
    fontWeight: '800',
  },
  infoPanel: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 6,
    backgroundColor: '#F8FAFC',
    padding: 10,
    gap: 4,
  },
  panelTitle: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#0056D2',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingBottom: 4,
    marginBottom: 2,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  infoLabel: {
    width: 104,
    fontSize: 11,
    color: '#64748B',
  },
  infoValue: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
    color: '#0F172A',
  },
  monoBlue: {
    color: '#0056D2',
    fontWeight: '800',
  },
  paidPill: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
  },
  paidPillText: {
    color: '#166534',
    fontSize: 9.5,
    fontWeight: '800',
  },
  tableWrap: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 4,
    overflow: 'hidden',
  },
  tableHead: {
    flexDirection: 'row',
    backgroundColor: '#0056D2',
    paddingHorizontal: 8,
    paddingVertical: 7,
    alignItems: 'center',
  },
  th: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  tableRow: {
    flexDirection: 'row',
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    alignItems: 'flex-start',
  },
  tableRowAlt: {
    backgroundColor: '#F8FAFC',
  },
  tdMuted: {
    fontSize: 10.5,
    color: '#64748B',
  },
  tdTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  tdBatch: {
    fontSize: 10,
    fontWeight: '600',
    color: '#0284C7',
    marginTop: 1,
  },
  tdHsn: {
    fontSize: 9.5,
    color: '#64748B',
    marginTop: 1,
  },
  tdQty: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0369A1',
  },
  tdText: {
    fontSize: 10.5,
    color: '#0F172A',
  },
  tdBold: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0F172A',
  },
  wordsLabel: {
    fontSize: 10.5,
    color: '#64748B',
  },
  wordsBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 6,
    padding: 8,
  },
  wordsText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  certCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 6,
    padding: 10,
  },
  certLogo: {
    height: 48,
    width: 64,
    borderRadius: 4,
  },
  certTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#15803D',
    marginBottom: 2,
  },
  certSub: {
    fontSize: 10,
    color: '#475569',
    lineHeight: 14,
  },
  taxSummaryBox: {
    borderTopWidth: 1,
    borderTopColor: '#CBD5E1',
    paddingTop: 10,
    gap: 4,
  },
  taxRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  taxRowDashed: {
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingTop: 5,
    marginTop: 2,
  },
  taxLabel: {
    fontSize: 11,
    color: '#64748B',
  },
  taxValue: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  grandTotalBand: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#0056D2',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 6,
  },
  grandTotalLabel: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },
  grandTotalVal: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    borderTopWidth: 1.5,
    borderTopColor: '#0056D2',
    paddingTop: 10,
    marginTop: 4,
  },
  declarationText: {
    fontSize: 9.5,
    color: '#64748B',
    lineHeight: 13,
  },
  verifiedFooterText: {
    fontSize: 9.5,
    fontWeight: '600',
    color: '#0056D2',
    marginTop: 2,
  },
  signatoryBox: {
    alignItems: 'flex-end',
    minWidth: 115,
  },
  signatoryName: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0056D2',
  },
  signatoryRole: {
    fontSize: 9,
    color: '#64748B',
    marginTop: 1,
    textAlign: 'right',
  },
  signLine: {
    marginTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#94A3B8',
    paddingTop: 2,
  },
  signLabel: {
    fontSize: 9,
    color: '#475569',
  },
  promoBannerBox: {
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#CBD5E1',
    borderStyle: 'dashed',
    paddingTop: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  promoBannerImg: {
    width: '100%',
    height: 110,
    borderRadius: 6,
  },
  actionsFooter: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 10,
  },
  waBtn: {
    backgroundColor: '#25D366',
  },
  printBtn: {
    backgroundColor: '#E2E8F0',
  },
  pdfBtn: {
    backgroundColor: '#FACC15',
  },
  actionBtnWhiteText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  actionBtnDarkText: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: '800',
  },
});
