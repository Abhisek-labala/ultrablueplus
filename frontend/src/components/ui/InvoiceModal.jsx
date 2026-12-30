import React, { useRef, useState, useEffect } from 'react';
import { Modal } from './Modal';
import { Button } from './Button';
import { Logo } from './Logo';
import {
  Printer,
  Download,
  CheckCircle2,
  Check,
  FileText
} from 'lucide-react';
import { COMPANY_INFO } from '../../config/companyInfo';
import { API_BASE_URL } from '../../services/api';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

// Helper to convert numbers to Indian Rupee Words
const numberToWords = (num) => {
  const a = ['', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ', 'Ten ', 'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen '];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const n = ('000000000' + Math.floor(Number(num) || 0)).substr(-9).match(/^(\d{2})(\d{2})(\d{2})(\d{1})(\d{2})$/);
  if (!n) return '';
  let str = '';
  str += (Number(n[1]) !== 0) ? (a[Number(n[1])] || b[n[1][0]] + ' ' + a[n[1][1]]) + 'Crore ' : '';
  str += (Number(n[2]) !== 0) ? (a[Number(n[2])] || b[n[2][0]] + ' ' + a[n[2][1]]) + 'Lakh ' : '';
  str += (Number(n[3]) !== 0) ? (a[Number(n[3])] || b[n[3][0]] + ' ' + a[n[3][1]]) + 'Thousand ' : '';
  str += (Number(n[4]) !== 0) ? (a[Number(n[4])] || b[n[4][0]] + ' ' + a[n[4][1]]) + 'Hundred ' : '';
  str += (Number(n[5]) !== 0) ? ((str !== '') ? 'and ' : '') + (a[Number(n[5])] || b[n[5][0]] + ' ' + a[n[5][1]]) : '';
  return str ? str.trim() + ' Rupees Only' : 'Zero Rupees Only';
};

// Official WhatsApp SVG icon component
export const WhatsAppIcon = ({ size = 16, color = 'currentColor', ...props }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill={color}
    style={{ flexShrink: 0 }}
    {...props}
  >
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.885-9.888 9.885m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L0 24l6.335-1.662c1.746.953 3.71 1.456 5.711 1.457h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
  </svg>
);

// Helper to normalize phone numbers for WhatsApp wa.me links
export const normalizePhoneForWhatsApp = (rawPhone) => {
  if (!rawPhone) return '';
  const digits = String(rawPhone).replace(/\D/g, '');
  if (digits.length === 10) {
    return '91' + digits;
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return '91' + digits.slice(1);
  }
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits;
  }
  return digits;
};

// Helper to generate formatted WhatsApp invoice message
export const generateWhatsAppInvoiceMessage = ({
  invoice,
  companyData,
  invNo,
  subtotal,
  discount,
  taxable,
  cgst,
  sgst,
  grandTotal,
  dateDisplay,
  depotDisplay,
  operatorDisplay,
  transporterNameDisplay,
  vehicleDisplay,
  driverNumberDisplay,
  paymentDisplay,
  customerNameDisplay,
  customerPhoneDisplay,
  customerVehicleDisplay,
  customerGstinDisplay,
  customerAddressDisplay,
  shippingNameDisplay,
  shippingGstinDisplay,
  shippingPhoneDisplay,
  shippingAddressDisplay
}) => {
  const items = invoice?.items || [];
  let itemsFormatted = '';

  if (Array.isArray(items) && items.length > 0) {
    itemsFormatted = items
      .map((item, idx) => {
        const name = item.name || item.product_name || invoice.productName || 'UltraBlue+ DEF';
        const qty = item.qty || item.quantity || 1;
        const unitPrice = parseFloat(item.unitPrice || item.unit_price || 0);
        const amount = parseFloat(item.amount ?? item.total ?? item.line_total ?? (unitPrice * qty));
        return `${idx + 1}. *${name}*\n   Qty: ${qty}  |  Rate: ₹${unitPrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}  |  Total: ₹${amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      })
      .join('\n');
  } else if (invoice?.productName) {
    itemsFormatted = `1. *${invoice.productName}*\n   Total: ₹${grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  } else {
    itemsFormatted = `1. *UltraBlue+ Diesel Exhaust Fluid*\n   Total: ₹${grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  const lines = [
    `🧾 *GST TAX INVOICE & DISPENSING SLIP*`,
    `*${companyData?.brand || 'ULTRABLUE+'}* — ${companyData?.name || 'AYUSH GREEN ENERGY'}`,
    `GSTIN: ${companyData?.gstin || ''}`,
    `Plant: ${companyData?.plantAddress || ''}`,
    `----------------------------------------`,
    `*Invoice No:* #${invNo}`,
    `*Date & Time:* ${dateDisplay || new Date().toLocaleString('en-IN')}`,
    `*Customer Name:* ${customerNameDisplay || 'Valued Customer'}`
  ];

  if (customerPhoneDisplay) {
    lines.push(`*Mobile / Phone:* ${customerPhoneDisplay}`);
  }
  if (customerVehicleDisplay) {
    lines.push(`*Vehicle No:* ${customerVehicleDisplay}`);
  }
  if (customerGstinDisplay) {
    lines.push(`*Customer GSTIN:* ${customerGstinDisplay}`);
  }
  if (customerAddressDisplay) {
    lines.push(`*Billing Address:* ${customerAddressDisplay}`);
  }
  if (transporterNameDisplay || vehicleDisplay || driverNumberDisplay) {
    lines.push(`*--- TRANSPORTER DETAILS ---*`);
    if (transporterNameDisplay) lines.push(`*Transporter Name:* ${transporterNameDisplay}`);
    if (vehicleDisplay) lines.push(`*Vehicle Number:* ${vehicleDisplay}`);
    if (driverNumberDisplay) lines.push(`*Driver Number:* ${driverNumberDisplay}`);
  }
  if (shippingNameDisplay || shippingGstinDisplay || shippingPhoneDisplay || shippingAddressDisplay) {
    lines.push(`*--- SHIPPING DETAILS ---*`);
    if (shippingNameDisplay) lines.push(`*Shipping Name:* ${shippingNameDisplay}`);
    if (shippingGstinDisplay) lines.push(`*Shipping GSTIN:* ${shippingGstinDisplay}`);
    if (shippingPhoneDisplay) lines.push(`*Shipping Phone:* ${shippingPhoneDisplay}`);
    if (shippingAddressDisplay) lines.push(`*Shipping Address:* ${shippingAddressDisplay}`);
  }
  if (depotDisplay) {
    lines.push(`*Depot / Hub:* ${depotDisplay}`);
  }
  if (operatorDisplay) {
    lines.push(`*POS Terminal:* ${operatorDisplay}`);
  }
  if (paymentDisplay) {
    const status = invoice.paymentStatus || invoice.payment_status || 'PAID';
    lines.push(`*Payment Mode:* ${paymentDisplay} (${status})`);
  }

  lines.push(`----------------------------------------`);
  lines.push(`*DESCRIPTION OF GOODS / PACKAGING:*`);
  lines.push(itemsFormatted);
  lines.push(`----------------------------------------`);
  lines.push(`*BILLING & TAX BREAKDOWN:*`);
  lines.push(`• Gross Subtotal: ₹${subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
  if (discount > 0) {
    lines.push(`• Counter Discount: -₹${discount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
  }
  lines.push(`• Total Taxable Value: ₹${taxable.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
  lines.push(`• Central GST (CGST @ 9%): ₹${cgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
  lines.push(`• State GST (SGST @ 9%): ₹${sgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
  const rawBreakdownTotal = (taxable + cgst + sgst);
  const diffRoundOff = Math.round((grandTotal - rawBreakdownTotal) * 100) / 100;
  if (Math.abs(diffRoundOff) > 0.001) {
    const sign = diffRoundOff >= 0 ? '+' : '-';
    lines.push(`• Round Off: ${sign}₹${Math.abs(diffRoundOff).toFixed(2)}`);
  }
  lines.push(`*👉 GRAND TOTAL (INR): ₹${grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}*`);
  lines.push(`----------------------------------------`);
  lines.push(`✅ *ISO 22241 & IS 17042 Certified Genuine DEF*`);
  lines.push(`Statutory: Computer-generated invoice verified by ${companyData?.name || 'Ayush Green Energy'} billing engine.`);
  if (companyData?.phone) {
    lines.push(`📞 Customer Support Helpline: ${companyData.phone}`);
  }

  return lines.join('\n');
};

export const InvoiceModal = ({ isOpen, onClose, invoice }) => {
  const invoicePrintRef = useRef(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [isSharingWhatsApp, setIsSharingWhatsApp] = useState(false);
  const [whatsAppNotice, setWhatsAppNotice] = useState('');

  const companyData = {
    name: COMPANY_INFO.name,
    brand: COMPANY_INFO.brandName,
    plantAddress: COMPANY_INFO.plantAddress,
    gstin: COMPANY_INFO.gstin,
    cin: COMPANY_INFO.cin,
    phone: COMPANY_INFO.salesHotline || COMPANY_INFO.phone || '',
    email: COMPANY_INFO.email || '',
    website: COMPANY_INFO.portalUrl || 'https://ultrablueplus.com'
  };
  const websiteDisplay = (companyData.website || '').replace(/^https?:\/\//i, '').replace(/\/$/, '');
  const footerWidthPct = Math.min(100, Math.max(20, Number(COMPANY_INFO.invoiceFooterWidth ?? 100) || 100));
  const footerHeightPx = Math.min(240, Math.max(40, Number(COMPANY_INFO.invoiceFooterHeight ?? 120) || 120));
  const footerAlignRaw = String(COMPANY_INFO.invoiceFooterAlign || 'center').toLowerCase();
  const footerAlign = ['left', 'center', 'right'].includes(footerAlignRaw) ? footerAlignRaw : 'center';
  const footerJustify = footerAlign === 'left' ? 'flex-start' : (footerAlign === 'right' ? 'flex-end' : 'center');
  const footerMargin = footerAlign === 'left' ? '0 auto 0 0' : (footerAlign === 'right' ? '0 0 0 auto' : '0 auto');

  if (!invoice) return null;

  const invNo = invoice.invoiceNumber || invoice.invoice_number || invoice.id || '';
  const subtotal = parseFloat(invoice.subtotal || 0);
  const discount = parseFloat(invoice.discount || invoice.discount_amount || 0);
  const taxable = parseFloat(invoice.taxable || invoice.taxable_amount || (subtotal - discount));
  const cgst = parseFloat(invoice.cgst || invoice.cgst_amount || 0);
  const sgst = parseFloat(invoice.sgst || invoice.sgst_amount || 0);
  const grandTotal = parseFloat(invoice.grandTotal || invoice.grand_total || (taxable + cgst + sgst));
  const roundOff = invoice.roundOff !== undefined
    ? parseFloat(invoice.roundOff)
    : (invoice.round_off !== undefined ? parseFloat(invoice.round_off) : Math.round((grandTotal - (taxable + cgst + sgst)) * 100) / 100);
  const dateDisplay = invoice.createdAt || invoice.created_at || invoice.date || '';
  const depotDisplay = invoice.depotName || invoice.location_name || invoice.location || '';
  const operatorDisplay = invoice.operatorName || invoice.operator_name || '';
  const rawVehicleDisplay = String(invoice.vehicleNumber || invoice.vehicle_number || invoice.vehicleNo || '').trim();
  const vehicleDisplay = /^(counter sale|direct counter sale)$/i.test(rawVehicleDisplay) ? '' : rawVehicleDisplay;
  const transporterNameDisplay = invoice.transporterName || invoice.transporter_name || '';
  const driverNumberDisplay = invoice.driverNumber || invoice.driver_number || '';
  const paymentDisplay = invoice.paymentMethod || invoice.payment_method || '';
  const customerNameDisplay = invoice.customerName || invoice.customer_name || 'Valued Customer';
  const customerPhoneDisplay = invoice.customerPhone || invoice.customer_phone || invoice.phone || invoice.mobile || '';
  const rawCustomerVehicleDisplay = String(invoice.customerVehicleNumber || invoice.customer_vehicle_number || '').trim();
  const customerVehicleDisplay = /^(counter sale|direct counter sale)$/i.test(rawCustomerVehicleDisplay) ? '' : rawCustomerVehicleDisplay;
  const customerGstinDisplay = invoice.customerGstin || invoice.customer_gstin || '';
  const customerAddressDisplay = invoice.customerAddress || invoice.customer_address || '';
  const shippingNameDisplay = invoice.shippingName || invoice.shipping_name || '';
  const shippingGstinDisplay = invoice.shippingGstin || invoice.shipping_gstin || '';
  const shippingPhoneDisplay = invoice.shippingPhone || invoice.shipping_phone || '';
  const shippingAddressDisplay = invoice.shippingAddress || invoice.shipping_address || '';
  const hasTransporterDetails = Boolean(transporterNameDisplay || vehicleDisplay || driverNumberDisplay);
  const hasShippingDetails = Boolean(shippingNameDisplay || shippingGstinDisplay || shippingPhoneDisplay || shippingAddressDisplay);

  // Share complete formatted invoice summary to customer via WhatsApp
  const handleShareWhatsApp = () => {
    setIsSharingWhatsApp(true);

    const messageText = generateWhatsAppInvoiceMessage({
      invoice,
      companyData,
      invNo,
      subtotal,
      discount,
      taxable,
      cgst,
      sgst,
      grandTotal,
      dateDisplay,
      depotDisplay,
      operatorDisplay,
      transporterNameDisplay,
      vehicleDisplay,
      driverNumberDisplay,
      paymentDisplay,
      customerNameDisplay,
      customerPhoneDisplay,
      customerVehicleDisplay,
      customerGstinDisplay,
      customerAddressDisplay,
      shippingNameDisplay,
      shippingGstinDisplay,
      shippingPhoneDisplay,
      shippingAddressDisplay
    });

    // Copy formatted invoice text to clipboard for quick paste or backup
    try {
      if (navigator?.clipboard?.writeText) {
        navigator.clipboard.writeText(messageText).catch(() => {});
      }
    } catch {
      // ignore
    }

    let targetPhone = normalizePhoneForWhatsApp(customerPhoneDisplay);

    if (!targetPhone || targetPhone.length < 10) {
      const prompted = window.prompt(
        'Customer mobile number is missing from this invoice.\nEnter 10-digit WhatsApp number (or leave blank to select chat directly in WhatsApp):',
        ''
      );
      if (prompted !== null) {
        targetPhone = normalizePhoneForWhatsApp(prompted);
      }
    }

    const whatsappUrl = targetPhone && targetPhone.length >= 10
      ? `https://wa.me/${targetPhone}?text=${encodeURIComponent(messageText)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(messageText)}`;

    window.open(whatsappUrl, '_blank', 'noopener,noreferrer');

    setWhatsAppNotice('WhatsApp opened & invoice data copied to clipboard!');
    setTimeout(() => {
      setIsSharingWhatsApp(false);
      setWhatsAppNotice('');
    }, 4000);
  };

  // Direct Real A4 PDF Download via Backend Dompdf (selectable text), with html2canvas fallback
  const handleDownloadPdf = async () => {
    setIsGeneratingPdf(true);
    try {
      const invoiceId = invoice?.invoice_number || invoice?.invoiceNumber || invoice?.id || invNo;
      if (invoiceId) {
        try {
          const pdfUrl = `${API_BASE_URL}/invoices/${encodeURIComponent(invoiceId)}/pdf`;
          const res = await fetch(pdfUrl, {
            method: 'GET',
            headers: { Accept: 'application/pdf' }
          });
          const contentType = (res.headers.get('content-type') || '').toLowerCase();
          if (res.ok && contentType.includes('application/pdf')) {
            const blob = await res.blob();
            const blobUrl = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = blobUrl;
            link.download = `${invNo || 'UltraBlue'}.pdf`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            setTimeout(() => window.URL.revokeObjectURL(blobUrl), 1000);
            return;
          }
          console.warn('Backend PDF endpoint did not return application/pdf:', {
            pdfUrl,
            status: res.status,
            contentType
          });
        } catch (backendErr) {
          console.warn('Backend PDF download failed, falling back to client render:', backendErr);
        }
      }

      const original = invoicePrintRef.current;
      if (!original) return;
      const A4_WIDTH_PX = 794;
      const MARGIN_X = 8;
      const MARGIN_Y = 8;
      const PDF_PRINT_WIDTH = 210 - (MARGIN_X * 2); // 194mm
      const MAX_PAGE_HEIGHT_MM = 297 - (MARGIN_Y * 2); // 281mm
      const MAX_PAGE_HEIGHT_PX = Math.floor(A4_WIDTH_PX * (MAX_PAGE_HEIGHT_MM / PDF_PRINT_WIDTH)); // ~1150px

      const applyCloneDesktopStyles = (node, { showRefStrip = false } = {}) => {
        node.style.width = `${A4_WIDTH_PX}px`;
        node.style.maxWidth = `${A4_WIDTH_PX}px`;
        node.style.minWidth = `${A4_WIDTH_PX}px`;
        node.style.boxSizing = 'border-box';
        node.style.padding = '14px 18px';
        node.style.margin = '0';
        node.style.border = 'none';
        node.style.borderRadius = '0';
        node.style.boxShadow = 'none';
        node.style.backgroundColor = '#FFFFFF';
        node.style.fontSize = '10.5px';
        node.style.lineHeight = '1.35';

        const headerRow = node.querySelector('.invoice-header-row');
        if (headerRow) {
          headerRow.style.display = 'grid';
          headerRow.style.gridTemplateColumns = '1fr 1fr';
          headerRow.style.alignItems = 'center';
          headerRow.style.gap = '10px';
          headerRow.style.paddingBottom = '8px';
          headerRow.style.marginBottom = '8px';
        }
        const headerLeft = node.querySelector('.invoice-header-left');
        if (headerLeft) {
          headerLeft.style.width = '100%';
          headerLeft.style.maxWidth = '100%';
          headerLeft.style.minWidth = '0';
          const logoWrap = headerLeft.querySelector('.ub-logo-container');
          if (logoWrap) {
            logoWrap.style.display = 'block';
            logoWrap.style.width = '100%';
          }
          const logoImg = headerLeft.querySelector('img');
          if (logoImg) {
            logoImg.style.width = '100%';
            logoImg.style.height = 'auto';
            logoImg.style.maxWidth = '100%';
            logoImg.style.objectFit = 'contain';
          }
        }
        const refStrip = node.querySelector('.invoice-page-ref-strip');
        if (refStrip) {
          refStrip.style.display = showRefStrip ? 'flex' : 'none';
          refStrip.style.padding = '3px 8px';
          refStrip.style.marginBottom = '6px';
          refStrip.style.fontSize = '9.5px';
        }
        const infoGrid = node.querySelector('.invoice-info-grid');
        if (infoGrid) {
          infoGrid.style.display = 'grid';
          infoGrid.style.gridTemplateColumns = '1fr 1fr';
          infoGrid.style.gap = '10px';
          infoGrid.style.marginTop = '2px';
          infoGrid.style.marginBottom = '10px';
          Array.from(infoGrid.children).forEach((card) => {
            card.style.padding = '8px 10px';
          });
        }
        const extraGrid = node.querySelector('.invoice-extra-grid');
        if (extraGrid) {
          const cardCount = extraGrid.children.length;
          extraGrid.style.display = 'grid';
          extraGrid.style.gridTemplateColumns = cardCount > 1 ? '1fr 1fr' : '1fr';
          extraGrid.style.gap = '10px';
          extraGrid.style.marginTop = '0';
          extraGrid.style.marginBottom = '10px';
          Array.from(extraGrid.children).forEach((card) => {
            card.style.padding = '8px 10px';
          });
        }
        const itemsWrap = node.querySelector('.invoice-items-table-wrap');
        if (itemsWrap) {
          itemsWrap.style.marginBottom = '10px';
        }
        node.querySelectorAll('.invoice-items-table th, .invoice-items-table td').forEach((cell) => {
          cell.style.padding = '6px 8px';
        });
        const summaryGrid = node.querySelector('.invoice-summary-grid');
        if (summaryGrid) {
          summaryGrid.style.display = 'grid';
          summaryGrid.style.gridTemplateColumns = '1fr 1fr';
          summaryGrid.style.gap = '12px';
          summaryGrid.style.paddingTop = '8px';
        }
        const footerRow = node.querySelector('.invoice-footer-row');
        if (footerRow) {
          footerRow.style.display = 'flex';
          footerRow.style.flexWrap = 'nowrap';
          footerRow.style.justifyContent = 'space-between';
          footerRow.style.marginTop = '10px';
          footerRow.style.paddingTop = '8px';
        }
        const promoBanner = node.querySelector('.invoice-promo-banner');
        if (promoBanner) {
          promoBanner.style.marginTop = '8px';
          promoBanner.style.paddingTop = '8px';
          promoBanner.style.flex = '1';
          promoBanner.style.display = 'flex';
          promoBanner.style.alignItems = 'center';
          promoBanner.style.justifyContent = footerJustify;
          promoBanner.style.width = '100%';
          const img = promoBanner.querySelector('img');
          if (img) {
            img.style.width = `${footerWidthPct}%`;
            img.style.maxWidth = '100%';
            img.style.height = 'auto';
            img.style.maxHeight = `${footerHeightPx}px`;
            img.style.margin = footerMargin;
            img.style.objectFit = 'contain';
          }
        }
        // Hide print-only spacer in PDF clone (we render explicit footer per PDF page)
        const tfootSpacer = node.querySelector('.invoice-print-tfoot');
        if (tfootSpacer) {
          tfootSpacer.style.display = 'none';
        }
      };

      const renderNodeToCanvas = async (node) => {
        const wrapper = document.createElement('div');
        wrapper.style.position = 'fixed';
        wrapper.style.left = '-9999px';
        wrapper.style.top = '0';
        wrapper.style.width = `${A4_WIDTH_PX}px`;
        wrapper.style.backgroundColor = '#FFFFFF';
        wrapper.style.zIndex = '-9999';
        wrapper.style.opacity = '0';
        wrapper.style.pointerEvents = 'none';
        wrapper.appendChild(node);
        document.body.appendChild(wrapper);
        await new Promise(r => setTimeout(r, 100));
        const canvas = await html2canvas(node, {
          scale: 2.2,
          useCORS: true,
          logging: false,
          backgroundColor: '#FFFFFF',
          width: A4_WIDTH_PX,
          windowWidth: 1200
        });
        document.body.removeChild(wrapper);
        return canvas;
      };

      const buildPdfFooterEl = (pageNum, totalPages, isContinued) => {
        const el = document.createElement('div');
        el.style.marginTop = '14px';
        el.style.paddingTop = '8px';
        el.style.borderTop = '1.5px solid #0056D2';
        el.style.display = 'flex';
        el.style.justifyContent = 'space-between';
        el.style.alignItems = 'center';
        el.style.fontSize = '9.5px';
        el.style.color = '#475569';
        el.innerHTML = `
          <span><strong>${companyData.name}</strong> • GSTIN: ${companyData.gstin} • ISO 22241 &amp; BIS Certified</span>
          <span>${isContinued ? 'Continued on next page...' : 'Subject to Odisha Jurisdiction • E. &amp; O.E.'}</span>
          <strong style="color:#0056D2;">Page ${pageNum} of ${totalPages}</strong>
        `;
        return el;
      };

      // First measure full height on an off-screen clone
      const measureClone = original.cloneNode(true);
      applyCloneDesktopStyles(measureClone, { showRefStrip: false });
      const fixedFooterMeasure = measureClone.querySelector('.invoice-print-page-footer');
      if (fixedFooterMeasure) fixedFooterMeasure.style.display = 'none';

      const measureWrapper = document.createElement('div');
      measureWrapper.style.position = 'fixed';
      measureWrapper.style.left = '-9999px';
      measureWrapper.style.top = '0';
      measureWrapper.style.width = `${A4_WIDTH_PX}px`;
      measureWrapper.style.visibility = 'hidden';
      measureWrapper.appendChild(measureClone);
      document.body.appendChild(measureWrapper);
      await new Promise(r => setTimeout(r, 60));

      const totalHeightPx = measureClone.scrollHeight;
      const itemRows = Array.from(measureClone.querySelectorAll('.invoice-items-table tbody tr'));
      const rowHeights = itemRows.map(r => r.getBoundingClientRect().height || 36);
      const theadHeight = measureClone.querySelector('.invoice-print-thead')?.getBoundingClientRect().height || 140;
      const infoGridHeight = measureClone.querySelector('.invoice-meta-sections')?.getBoundingClientRect().height
        || measureClone.querySelector('.invoice-info-grid')?.getBoundingClientRect().height
        || 110;
      const tableHeaderHeight = measureClone.querySelector('.invoice-items-table thead')?.getBoundingClientRect().height || 28;
      const summaryHeight = measureClone.querySelector('.invoice-summary-block')?.getBoundingClientRect().height || 175;
      const footerRowHeight = measureClone.querySelector('.invoice-footer-row')?.getBoundingClientRect().height || 75;
      const promoBannerHeight = measureClone.querySelector('.invoice-promo-banner')?.getBoundingClientRect().height || 0;
      document.body.removeChild(measureWrapper);

      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

      // Single-page fast path (leave ~34px for the bottom PDF footer)
      if (totalHeightPx <= MAX_PAGE_HEIGHT_PX - 34 || itemRows.length === 0) {
        const singleClone = original.cloneNode(true);
        applyCloneDesktopStyles(singleClone, { showRefStrip: false });
        singleClone.style.minHeight = `${MAX_PAGE_HEIGHT_PX}px`;
        singleClone.style.display = 'flex';
        singleClone.style.flexDirection = 'column';
        singleClone.style.justifyContent = 'space-between';
        const fixedFooter = singleClone.querySelector('.invoice-print-page-footer');
        if (fixedFooter) fixedFooter.style.display = 'none';
        singleClone.appendChild(buildPdfFooterEl(1, 1, false));

        const canvas = await renderNodeToCanvas(singleClone);
        const imgData = canvas.toDataURL('image/png');
        const pdfPrintHeight = (canvas.height * PDF_PRINT_WIDTH) / canvas.width;
        pdf.addImage(imgData, 'PNG', MARGIN_X, MARGIN_Y, PDF_PRINT_WIDTH, Math.min(pdfPrintHeight, MAX_PAGE_HEIGHT_MM));
        pdf.save(`${invNo || 'UltraBlue'}.pdf`);
        return;
      }

      // Multi-page pagination by item rows so no row or summary block ever splits
      const pageFooterReserve = 36;
      const paddingReserve = 36;
      const summaryOnlyHeight = summaryHeight + 14;
      const signAndPromoHeight = footerRowHeight + promoBannerHeight + 24;
      const pages = []; // array of { startIdx, endIdx, isFirst, showSummary, showSignAndPromo }

      let idx = 0;
      let isFirst = true;
      while (idx < itemRows.length) {
        const fixedTop = theadHeight + (isFirst ? infoGridHeight + 12 : 18) + tableHeaderHeight;
        const availableForRowsAndTail = MAX_PAGE_HEIGHT_PX - paddingReserve - pageFooterReserve - fixedTop;
        let used = 0;
        const startIdx = idx;

        while (idx < itemRows.length) {
          const nextH = rowHeights[idx];
          if (used + nextH > availableForRowsAndTail && idx > startIdx) {
            break;
          }
          used += nextH;
          idx++;
        }

        const allItemsPlaced = idx >= itemRows.length;
        const fitsSummaryHere = allItemsPlaced && (used + summaryOnlyHeight <= availableForRowsAndTail);
        const fitsSignAndPromoHere = fitsSummaryHere && (used + summaryOnlyHeight + signAndPromoHeight <= availableForRowsAndTail);

        pages.push({
          startIdx,
          endIdx: idx,
          isFirst,
          showSummary: fitsSummaryHere,
          showSignAndPromo: fitsSignAndPromoHere
        });
        isFirst = false;

        if (allItemsPlaced && !fitsSignAndPromoHere) {
          // Add a dedicated final page for whatever tail blocks didn't fit
          pages.push({
            startIdx: itemRows.length,
            endIdx: itemRows.length,
            isFirst: false,
            showSummary: !fitsSummaryHere,
            showSignAndPromo: true
          });
        }
      }

      const totalPages = pages.length;
      for (let p = 0; p < totalPages; p++) {
        const spec = pages[p];
        const pageClone = original.cloneNode(true);
        applyCloneDesktopStyles(pageClone, { showRefStrip: !spec.isFirst });
        pageClone.style.minHeight = `${MAX_PAGE_HEIGHT_PX}px`;
        pageClone.style.display = 'flex';
        pageClone.style.flexDirection = 'column';
        pageClone.style.justifyContent = 'space-between';

        const fixedFooter = pageClone.querySelector('.invoice-print-page-footer');
        if (fixedFooter) fixedFooter.style.display = 'none';

        if (!spec.isFirst) {
          const metaSections = pageClone.querySelector('.invoice-meta-sections');
          if (metaSections) metaSections.style.display = 'none';
          const infoGrid = pageClone.querySelector('.invoice-info-grid');
          if (infoGrid) infoGrid.style.display = 'none';
          const extraGrid = pageClone.querySelector('.invoice-extra-grid');
          if (extraGrid) extraGrid.style.display = 'none';
        }

        const cloneRows = Array.from(pageClone.querySelectorAll('.invoice-items-table tbody tr'));
        cloneRows.forEach((row, rIdx) => {
          if (rIdx < spec.startIdx || rIdx >= spec.endIdx) {
            row.remove();
          }
        });

        if (spec.startIdx >= spec.endIdx) {
          const tableWrap = pageClone.querySelector('.invoice-items-table-wrap');
          if (tableWrap) tableWrap.style.display = 'none';
        }

        if (!spec.showSummary) {
          const summaryBlock = pageClone.querySelector('.invoice-summary-block');
          if (summaryBlock) summaryBlock.style.display = 'none';
        }
        if (!spec.showSignAndPromo) {
          const footerRow = pageClone.querySelector('.invoice-footer-row');
          if (footerRow) footerRow.style.display = 'none';
          const promoBanner = pageClone.querySelector('.invoice-promo-banner');
          if (promoBanner) promoBanner.style.display = 'none';
        }

        pageClone.appendChild(buildPdfFooterEl(p + 1, totalPages, p < totalPages - 1));

        const canvas = await renderNodeToCanvas(pageClone);
        const imgData = canvas.toDataURL('image/png');
        const pdfPrintHeight = (canvas.height * PDF_PRINT_WIDTH) / canvas.width;

        if (p > 0) pdf.addPage();
        pdf.addImage(imgData, 'PNG', MARGIN_X, MARGIN_Y, PDF_PRINT_WIDTH, Math.min(pdfPrintHeight, MAX_PAGE_HEIGHT_MM));
      }

      pdf.save(`${invNo || 'UltraBlue'}.pdf`);
    } catch (err) {
      console.error('PDF generation error:', err);
      handlePrint();
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handlePrint = () => {
    if (!invoicePrintRef.current) {
      window.print();
      return;
    }

    try {
      const printContent = invoicePrintRef.current.outerHTML;
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      document.body.appendChild(iframe);

      const doc = iframe.contentWindow.document;
      doc.open();
      doc.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8" />
            <title>${invNo || 'UltraBlue'}</title>
            <style>
              @page {
                size: A4 portrait;
                margin: 6mm 7mm 10mm 7mm;
                @bottom-right {
                  content: "Page " counter(page) " of " counter(pages);
                  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
                  font-size: 8.5pt;
                  font-weight: 700;
                  color: #0056D2;
                }
              }
              * {
                box-sizing: border-box;
                margin: 0;
                padding: 0;
              }
              body {
                background-color: #FFFFFF !important;
                color: #0F172A !important;
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
                padding: 0;
              }
              .printable-invoice-container {
                border: none !important;
                border-radius: 0 !important;
                padding: 0 !important;
                box-shadow: none !important;
                width: 100% !important;
                min-height: calc(100vh - 30px) !important;
                display: flex !important;
                flex-direction: column !important;
                font-size: 10.5px !important;
                line-height: 1.35 !important;
              }
              .invoice-print-layout {
                width: 100% !important;
                border-collapse: collapse !important;
              }
              .invoice-print-thead {
                display: table-header-group !important;
              }
              .invoice-print-tfoot {
                display: table-footer-group !important;
              }
              .invoice-print-footer-spacer {
                height: 28px !important;
              }
              .invoice-page-ref-strip {
                display: flex !important;
                padding: 3px 8px !important;
                margin-bottom: 6px !important;
                font-size: 9.5px !important;
              }
              .invoice-header-row {
                display: grid !important;
                grid-template-columns: 1fr 1fr !important;
                align-items: center !important;
                gap: 10px !important;
                padding-bottom: 8px !important;
                margin-bottom: 8px !important;
              }
              .invoice-header-left {
                width: 100% !important;
                max-width: 100% !important;
                min-width: 0 !important;
              }
              .invoice-header-left .ub-logo-container {
                display: block !important;
                width: 100% !important;
              }
              .invoice-header-left img {
                width: 100% !important;
                height: auto !important;
                max-width: 100% !important;
                object-fit: contain !important;
              }
              .invoice-statutory-box {
                justify-self: end !important;
              }
              .invoice-info-grid {
                display: grid !important;
                grid-template-columns: 1fr 1fr !important;
                gap: 10px !important;
                margin-top: 2px !important;
                margin-bottom: 10px !important;
              }
              .invoice-info-grid > div {
                padding: 8px 10px !important;
              }
              .invoice-extra-grid {
                display: grid !important;
                grid-template-columns: ${hasTransporterDetails && hasShippingDetails ? '1fr 1fr' : '1fr'} !important;
                gap: 10px !important;
                margin-top: 0 !important;
                margin-bottom: 10px !important;
              }
              .invoice-extra-grid > div {
                padding: 8px 10px !important;
              }
              .invoice-items-table-wrap {
                margin-bottom: 10px !important;
              }
              .invoice-items-table th {
                padding: 6px 8px !important;
              }
              .invoice-items-table td {
                padding: 6px 8px !important;
              }
              .invoice-summary-grid {
                display: grid !important;
                grid-template-columns: 1fr 1fr !important;
                gap: 12px !important;
                padding-top: 8px !important;
              }
              .invoice-footer-row {
                display: flex !important;
                flex-wrap: nowrap !important;
                justify-content: space-between !important;
                margin-top: 10px !important;
                padding-top: 8px !important;
              }
              .invoice-promo-banner {
                margin-top: 8px !important;
                padding-top: 8px !important;
                flex: 1 !important;
                display: flex !important;
                align-items: center !important;
                justify-content: ${footerJustify} !important;
                width: 100% !important;
              }
              .invoice-promo-banner img {
                width: ${footerWidthPct}% !important;
                max-width: 100% !important;
                height: auto !important;
                max-height: ${footerHeightPx}px !important;
                margin: ${footerMargin} !important;
                object-fit: contain !important;
              }
              table {
                border-collapse: collapse;
              }
              .invoice-items-table thead {
                display: table-header-group !important;
              }
              .invoice-items-table tr {
                break-inside: avoid !important;
                page-break-inside: avoid !important;
              }
              .invoice-summary-block,
              .invoice-footer-row,
              .invoice-promo-banner {
                break-inside: avoid !important;
                page-break-inside: avoid !important;
              }
              .invoice-print-page-footer {
                display: flex !important;
                position: fixed !important;
                bottom: 0 !important;
                left: 0 !important;
                right: 0 !important;
                background-color: #FFFFFF !important;
                border-top: 1.5px solid #0056D2 !important;
                padding: 5px 2px 1px 2px !important;
                justify-content: space-between !important;
                align-items: center !important;
                font-size: 8.5px !important;
                color: #475569 !important;
                z-index: 9999 !important;
              }
            </style>
          </head>
          <body>
            ${printContent}
          </body>
        </html>
      `);
      doc.close();

      setTimeout(() => {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
        setTimeout(() => {
          if (document.body.contains(iframe)) {
            document.body.removeChild(iframe);
          }
        }, 1500);
      }, 300);
    } catch (err) {
      console.error('Print iframe error:', err);
      window.print();
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Tax Invoice #${invNo}`}
      subtitle="GST Tax Invoice & ISO 22241 Verification Slip"
      maxWidth="840px"
      icon={FileText}
      footer={
        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ fontSize: 'var(--font-size-xs)', color: whatsAppNotice ? '#16A34A' : 'var(--status-success)', display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600 }}>
            <CheckCircle2 size={16} />
            {whatsAppNotice || (invoice?.is_sms_sent || invoice?.smsSent ? 'Stock successfully decremented & SMS dispatched' : 'Stock successfully decremented & verified')}
          </div>
          <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap', alignItems: 'center' }}>
            <Button
              variant="primary"
              size="sm"
              icon={WhatsAppIcon}
              onClick={handleShareWhatsApp}
              style={{
                backgroundColor: '#25D366',
                borderColor: '#25D366',
                color: '#FFFFFF',
                fontWeight: 600,
                boxShadow: '0 2px 8px rgba(37, 211, 102, 0.28)'
              }}
              title={customerPhoneDisplay ? `Share invoice via WhatsApp to ${customerPhoneDisplay}` : 'Share invoice via WhatsApp'}
            >
              {isSharingWhatsApp ? 'Opening WhatsApp...' : 'Share on WhatsApp'}
            </Button>
            <Button variant="secondary" size="sm" icon={Printer} onClick={handlePrint}>
              Print Invoice
            </Button>
            <Button
              variant="gold"
              size="sm"
              icon={Download}
              disabled={isGeneratingPdf}
              onClick={handleDownloadPdf}
            >
              {isGeneratingPdf ? 'Generating PDF...' : 'Download PDF'}
            </Button>
          </div>
        </div>
      }
    >
      <div className="invoice-scroll-wrapper" style={{ width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
        {/* HIGH-RES PRINTABLE INVOICE DOCUMENT CONTAINER */}
        <div
          ref={invoicePrintRef}
          className="printable-invoice-container"
          style={{
            backgroundColor: '#FFFFFF',
            color: '#0F172A',
            padding: '24px 20px',
            borderRadius: '8px',
            border: '1.5px solid #0056D2',
            boxShadow: '0 4px 20px rgba(0,0,0,0.06)',
            fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
            fontSize: '11.5px',
            lineHeight: '1.45',
            minWidth: '0',
            width: '100%',
            boxSizing: 'border-box'
          }}
        >
          <table className="invoice-print-layout" style={{ width: '100%', borderCollapse: 'collapse' }}>
            {/* REPEATING HEADER ON EVERY PRINTED PAGE */}
            <thead className="invoice-print-thead">
              <tr>
                <td style={{ padding: 0 }}>
                  {/* Single-Row Header: Left 50% Logo (aligned with Invoice Info) | Right GST & Statutory Details */}
                  <div className="invoice-header-row" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 250px), 1fr))', alignItems: 'center', borderBottom: '2px solid #0056D2', paddingBottom: '12px', marginBottom: '12px', gap: '14px' }}>
                    {/* Left: Logo aligned with Invoice & Dispensing Info + Small Company Name */}
                    <div className="invoice-header-left" style={{ width: '100%', minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '3px' }}>
                      <Logo size="large" variant="light" subtitle={true} fullWidth={true} stretch={false} />
                      <h2 style={{ margin: '2px 0 0 0', fontSize: '12.5px', fontWeight: 800, color: '#15803D', letterSpacing: '-0.01em', lineHeight: 1.2 }}>
                        {companyData.name}
                      </h2>
                    </div>

                    {/* Right: Statutory Registration Details */}
                    <div className="invoice-statutory-box" style={{ justifySelf: 'end', textAlign: 'right', fontSize: '11px', color: '#334155', backgroundColor: '#F8FAFC', padding: '9px 14px', borderRadius: '8px', border: '1px solid #E2E8F0', minWidth: '215px' }}>
                      <div><span style={{ color: '#64748B' }}>GSTIN:</span> <strong style={{ fontFamily: 'monospace', color: '#0056D2', fontSize: '12px' }}>{companyData.gstin}</strong></div>
                      {companyData.phone && <div style={{ color: '#64748B', marginTop: '3px', fontSize: '10px' }}>Helpline: {companyData.phone}</div>}
                      {companyData.email && <div style={{ color: '#64748B', fontSize: '10px' }}>Email: {companyData.email}</div>}
                      {websiteDisplay && <div style={{ color: '#64748B', fontSize: '10px' }}>Website: {websiteDisplay}</div>}
                    </div>
                  </div>

                  {/* Title & Official Stamp Band */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#0056D2', color: '#FFFFFF', padding: '7px 14px', borderRadius: '4px', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
                    <div style={{ fontSize: '13px', fontWeight: 900, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                      TAX INVOICE &amp; DISPENSING SLIP
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', backgroundColor: '#FFFFFF', color: '#0056D2', padding: '2px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: 800 }}>
                      <Check size={12} strokeWidth={3} />
                      <span>ORIGINAL FOR RECIPIENT</span>
                    </div>
                  </div>

                  {/* Compact Reference Strip (shown on every printed/PDF page so continuation pages stay identified) */}
                  <div
                    className="invoice-page-ref-strip"
                    style={{
                      display: 'none',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      backgroundColor: '#F1F5F9',
                      border: '1px solid #CBD5E1',
                      borderRadius: '4px',
                      padding: '4px 10px',
                      marginBottom: '10px',
                      fontSize: '10px',
                      color: '#334155',
                      gap: '12px'
                    }}
                  >
                    <span><strong>Invoice No:</strong> <span style={{ color: '#0056D2', fontFamily: 'monospace', fontWeight: 800 }}>{invNo}</span></span>
                    <span><strong>Date:</strong> {dateDisplay}</span>
                    <span><strong>Customer:</strong> {customerNameDisplay}</span>
                    {vehicleDisplay && <span><strong>Vehicle:</strong> {vehicleDisplay}</span>}
                  </div>
                </td>
              </tr>
            </thead>

            {/* MAIN INVOICE BODY */}
            <tbody className="invoice-print-tbody">
              <tr>
                <td style={{ padding: 0 }}>
                  {/* Invoice & Customer Metadata 2x2 Grid */}
                  <div className="invoice-meta-sections" style={{ marginTop: '6px', marginBottom: '16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    <div className="invoice-info-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 250px), 1fr))', gap: '14px' }}>
                      {/* Left: Invoice Metadata */}
                      <div style={{ border: '1px solid #E2E8F0', borderRadius: '6px', padding: '12px', backgroundColor: '#F8FAFC' }}>
                        <div style={{ fontSize: '11px', fontWeight: 800, color: '#0056D2', textTransform: 'uppercase', marginBottom: '8px', borderBottom: '1px solid #E2E8F0', paddingBottom: '4px' }}>
                          Invoice &amp; Dispensing Info
                        </div>
                        <table style={{ width: '100%', fontSize: '11px' }}>
                          <tbody>
                            <tr>
                              <td style={{ color: '#64748B', padding: '2px 0', width: '110px' }}>Invoice No:</td>
                              <td><strong style={{ color: '#0056D2', fontFamily: 'monospace', fontSize: '12px' }}>{invNo}</strong></td>
                            </tr>
                            <tr>
                              <td style={{ color: '#64748B', padding: '2px 0' }}>Date &amp; Time:</td>
                              <td><strong>{dateDisplay}</strong></td>
                            </tr>
                            {depotDisplay && (
                              <tr>
                                <td style={{ color: '#64748B', padding: '2px 0' }}>Depot / Hub:</td>
                                <td><strong>{depotDisplay}</strong></td>
                              </tr>
                            )}
                            <tr>
                              <td style={{ color: '#64748B', padding: '2px 0' }}>GSTIN:</td>
                              <td><strong style={{ fontFamily: 'monospace', color: '#0056D2' }}>{companyData.gstin}</strong></td>
                            </tr>
                            <tr>
                              <td style={{ color: '#64748B', padding: '2px 0', verticalAlign: 'top' }}>Address:</td>
                              <td><strong>Basudevpur, Bhadrak, Odisha, 756125</strong></td>
                            </tr>
                          </tbody>
                        </table>
                      </div>

                      {/* Right: Billed To / Customer Details */}
                      <div style={{ border: '1px solid #E2E8F0', borderRadius: '6px', padding: '12px', backgroundColor: '#F8FAFC' }}>
                        <div style={{ fontSize: '11px', fontWeight: 800, color: '#0056D2', textTransform: 'uppercase', marginBottom: '8px', borderBottom: '1px solid #E2E8F0', paddingBottom: '4px' }}>
                          Billed To / Recipient Details
                        </div>
                        <table style={{ width: '100%', fontSize: '11px' }}>
                          <tbody>
                            <tr>
                              <td style={{ color: '#64748B', padding: '2px 0', width: '110px' }}>Customer Name:</td>
                              <td><strong style={{ color: '#0F172A' }}>{customerNameDisplay}</strong></td>
                            </tr>
                            {customerPhoneDisplay && (
                              <tr>
                                <td style={{ color: '#64748B', padding: '2px 0' }}>Mobile / Phone:</td>
                                <td><strong>{customerPhoneDisplay}</strong></td>
                              </tr>
                            )}
                            {customerVehicleDisplay && (
                              <tr>
                                <td style={{ color: '#64748B', padding: '2px 0' }}>Vehicle No:</td>
                                <td><strong style={{ fontFamily: 'monospace', color: '#0056D2' }}>{customerVehicleDisplay}</strong></td>
                              </tr>
                            )}
                            {customerGstinDisplay && (
                              <tr>
                                <td style={{ color: '#64748B', padding: '2px 0' }}>GSTIN:</td>
                                <td><strong style={{ fontFamily: 'monospace', color: '#0056D2' }}>{customerGstinDisplay}</strong></td>
                              </tr>
                            )}
                            {customerAddressDisplay && (
                              <tr>
                                <td style={{ color: '#64748B', padding: '2px 0', verticalAlign: 'top' }}>Billing Address:</td>
                                <td><strong style={{ color: '#0F172A', whiteSpace: 'pre-line' }}>{customerAddressDisplay}</strong></td>
                              </tr>
                            )}
                            {paymentDisplay && (
                              <tr>
                                <td style={{ color: '#64748B', padding: '2px 0' }}>Payment Mode:</td>
                                <td><strong style={{ color: '#059669' }}>{paymentDisplay}</strong></td>
                              </tr>
                            )}
                            <tr>
                              <td style={{ color: '#64748B', padding: '2px 0' }}>Payment Status:</td>
                              <td><span style={{ backgroundColor: '#DCFCE7', color: '#166534', padding: '1px 6px', borderRadius: '4px', fontWeight: 800, fontSize: '10px' }}>{invoice.paymentStatus || 'PAID (100% SETTLED)'}</span></td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {(hasTransporterDetails || hasShippingDetails) && (
                      <div className="invoice-extra-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 250px), 1fr))', gap: '14px' }}>
                        {/* Left: Transporter Details */}
                        {hasTransporterDetails && (
                          <div style={{ border: '1px solid #E2E8F0', borderRadius: '6px', padding: '12px', backgroundColor: '#F8FAFC' }}>
                            <div style={{ fontSize: '11px', fontWeight: 800, color: '#0056D2', textTransform: 'uppercase', marginBottom: '8px', borderBottom: '1px solid #E2E8F0', paddingBottom: '4px' }}>
                              Transporter Details
                            </div>
                            <table style={{ width: '100%', fontSize: '11px' }}>
                              <tbody>
                                {transporterNameDisplay && (
                                  <tr>
                                    <td style={{ color: '#64748B', padding: '2px 0', width: '110px' }}>Transporter Name:</td>
                                    <td><strong style={{ color: '#0F172A' }}>{transporterNameDisplay}</strong></td>
                                  </tr>
                                )}
                                {vehicleDisplay && (
                                  <tr>
                                    <td style={{ color: '#64748B', padding: '2px 0', width: '110px' }}>Vehicle Number:</td>
                                    <td><strong style={{ color: '#0056D2', fontFamily: 'monospace', fontSize: '12px' }}>{vehicleDisplay}</strong></td>
                                  </tr>
                                )}
                                {driverNumberDisplay && (
                                  <tr>
                                    <td style={{ color: '#64748B', padding: '2px 0', width: '110px' }}>Driver Number:</td>
                                    <td><strong>{driverNumberDisplay}</strong></td>
                                  </tr>
                                )}
                              </tbody>
                            </table>
                          </div>
                        )}

                        {/* Right: Shipping Details */}
                        {hasShippingDetails && (
                          <div style={{ border: '1px solid #E2E8F0', borderRadius: '6px', padding: '12px', backgroundColor: '#F8FAFC' }}>
                            <div style={{ fontSize: '11px', fontWeight: 800, color: '#0056D2', textTransform: 'uppercase', marginBottom: '8px', borderBottom: '1px solid #E2E8F0', paddingBottom: '4px' }}>
                              Shipping Details
                            </div>
                            <table style={{ width: '100%', fontSize: '11px' }}>
                              <tbody>
                                {shippingNameDisplay && (
                                  <tr>
                                    <td style={{ color: '#64748B', padding: '2px 0', width: '110px' }}>Name:</td>
                                    <td><strong style={{ color: '#0F172A' }}>{shippingNameDisplay}</strong></td>
                                  </tr>
                                )}
                                {shippingGstinDisplay && (
                                  <tr>
                                    <td style={{ color: '#64748B', padding: '2px 0', width: '110px' }}>GSTIN:</td>
                                    <td><strong style={{ fontFamily: 'monospace', color: '#0056D2' }}>{shippingGstinDisplay}</strong></td>
                                  </tr>
                                )}
                                {shippingPhoneDisplay && (
                                  <tr>
                                    <td style={{ color: '#64748B', padding: '2px 0', width: '110px' }}>Phone No:</td>
                                    <td><strong>{shippingPhoneDisplay}</strong></td>
                                  </tr>
                                )}
                                {shippingAddressDisplay && (
                                  <tr>
                                    <td style={{ color: '#64748B', padding: '2px 0', width: '110px', verticalAlign: 'top' }}>Shipping Address:</td>
                                    <td><strong style={{ color: '#0F172A', whiteSpace: 'pre-line' }}>{shippingAddressDisplay}</strong></td>
                                  </tr>
                                )}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Itemized Table with Horizontal Touch Scroll */}
                  <div className="invoice-items-table-wrap" style={{ width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch', marginBottom: '16px', border: '1px solid #CBD5E1', borderRadius: '4px' }}>
                    <table className="invoice-items-table" style={{ width: '100%', minWidth: '480px', borderCollapse: 'collapse' }}>
                      <thead>
                        <tr style={{ backgroundColor: '#0056D2', color: '#FFFFFF', fontSize: '10.5px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                          <th style={{ padding: '8px 10px', textAlign: 'left', width: '30px' }}>#</th>
                          <th style={{ padding: '8px 10px', textAlign: 'left' }}>Description of Goods / Packaging</th>
                          <th style={{ padding: '8px 10px', textAlign: 'center', width: '75px' }}>HSN Code</th>
                          <th style={{ padding: '8px 10px', textAlign: 'center', width: '75px' }}>Qty</th>
                          <th style={{ padding: '8px 10px', textAlign: 'right', width: '90px' }}>Rate/Unit (₹)</th>
                          <th style={{ padding: '8px 10px', textAlign: 'right', width: '100px' }}>Total Value (₹)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(invoice.items || []).map((item, idx) => {
                          const itemPrice = parseFloat(item.unitPrice || 0);
                          const itemQty = parseInt(item.qty || item.quantity || 1, 10);
                          const itemTotal = parseFloat(item.amount ?? item.total ?? (itemPrice * itemQty));

                          return (
                            <tr key={idx} style={{ borderBottom: '1px solid #E2E8F0', backgroundColor: idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC', breakInside: 'avoid', pageBreakInside: 'avoid' }}>
                              <td style={{ padding: '9px 10px', color: '#64748B' }}>{idx + 1}</td>
                              <td style={{ padding: '9px 10px' }}>
                                <strong style={{ color: '#0F172A', fontSize: '12.5px' }}>{item.name || invoice.productName || ''}</strong>
                              </td>
                              <td style={{ padding: '9px 10px', textAlign: 'center', fontFamily: 'monospace', fontWeight: 600 }}>{item.hsn_code || item.hsn || COMPANY_INFO.defaultHsn || '31021000'}</td>
                              <td style={{ padding: '9px 10px', textAlign: 'center', fontWeight: 800, color: '#0369A1' }}>{itemQty}</td>
                              <td style={{ padding: '9px 10px', textAlign: 'right' }}>₹ {itemPrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                              <td style={{ padding: '9px 10px', textAlign: 'right', fontWeight: 800 }}>₹ {itemTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Summary, Certification Badge, and GST Tax Breakdown (never splits across pages) */}
                  <div className="invoice-summary-block" style={{ breakInside: 'avoid', pageBreakInside: 'avoid' }}>
                    <div className="invoice-summary-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: '16px', alignItems: 'flex-start', borderTop: '1px solid #CBD5E1', paddingTop: '14px' }}>
                      {/* Left: Amount in Words & Manufacturer Certification */}
                      <div>
                        <div style={{ fontSize: '10.5px', color: '#64748B', marginBottom: '4px' }}>Invoice Amount (in words):</div>
                        <div style={{ fontSize: '11.5px', fontWeight: 800, color: '#0F172A', backgroundColor: '#F8FAFC', padding: '8px 10px', borderRadius: '6px', border: '1px solid #E2E8F0' }}>
                          {numberToWords(grandTotal)}
                        </div>

                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '12px',
                          marginTop: '12px',
                          backgroundColor: '#FFFFFF',
                          padding: '8px 12px',
                          borderRadius: '6px',
                          border: '1px solid #E2E8F0',
                          boxShadow: '0 1px 3px rgba(0,0,0,0.03)'
                        }}>
                          <img
                            src="/images/ayush_green_energy_logo.jpg"
                            alt="Ayush Green Energy"
                            style={{
                              height: '52px',
                              width: 'auto',
                              objectFit: 'contain',
                              borderRadius: '4px',
                              flexShrink: 0
                            }}
                          />
                          <div style={{ fontSize: '10px', color: '#475569', lineHeight: 1.4 }}>
                            <strong style={{ fontSize: '11.5px', color: '#15803D', display: 'block', marginBottom: '2px' }}>
                              Ayush Green Energy
                            </strong>
                            <span>Manufacturer of Genuine DEF • ISO 22241 &amp; BIS Certified AUS 32 Fleet Solution</span>
                          </div>
                        </div>
                      </div>

                      {/* Right: Detailed Tax Summary */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0', fontSize: '11.5px' }}>
                          <span style={{ color: '#64748B' }}>Gross Subtotal:</span>
                          <strong>₹ {subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                        </div>
                        {discount > 0 && (
                          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0', color: '#16A34A', fontSize: '11.5px', fontWeight: 700 }}>
                            <span>Counter Discount:</span>
                            <span>- ₹ {discount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          </div>
                        )}
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0', borderTop: '1px dashed #E2E8F0', fontSize: '11.5px' }}>
                          <span style={{ color: '#64748B' }}>Total Taxable Value:</span>
                          <strong>₹ {taxable.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0', fontSize: '11.5px' }}>
                          <span style={{ color: '#64748B' }}>Central GST (CGST @ 9%):</span>
                          <strong>₹ {cgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0', fontSize: '11.5px' }}>
                          <span style={{ color: '#64748B' }}>State GST (SGST @ 9%):</span>
                          <strong>₹ {sgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                        </div>
                        {Math.abs(roundOff) > 0.001 && (
                          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0', fontSize: '11.5px' }}>
                            <span style={{ color: '#64748B' }}>Round Off:</span>
                            <strong style={{ color: roundOff >= 0 ? '#16A34A' : '#D97706' }}>
                              {roundOff >= 0 ? `+ ₹ ${roundOff.toFixed(2)}` : `- ₹ ${Math.abs(roundOff).toFixed(2)}`}
                            </strong>
                          </div>
                        )}

                        {/* Grand Total Highlight Badge */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 14px', backgroundColor: '#0056D2', color: '#FFFFFF', borderRadius: '6px', marginTop: '6px', alignItems: 'center' }}>
                          <span style={{ fontSize: '12px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                            Grand Total (INR):
                          </span>
                          <span style={{ fontSize: '17px', fontWeight: 900 }}>
                            ₹ {grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Bottom Compliance Certification Seal & System Signature Stamp */}
                  <div className="invoice-footer-row" style={{ marginTop: '18px', borderTop: '1.5px solid #0056D2', paddingTop: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', fontSize: '9.5px', color: '#64748B', flexWrap: 'wrap', gap: '12px', breakInside: 'avoid', pageBreakInside: 'avoid' }}>
                    <div style={{ maxWidth: '420px' }}>
                      <strong>Statutory Declaration:</strong> We declare that this invoice shows actual price of the goods described and all particulars are true and correct.<br />
                      <span style={{ color: '#0056D2', fontWeight: 600 }}>This is a computer-generated tax invoice verified by {companyData.name} billing engine.</span>
                    </div>
                    <div style={{ textAlign: 'right', minWidth: '160px' }}>
                      <div style={{ color: '#0056D2', fontWeight: 800, fontSize: '12px' }}>
                        {operatorDisplay || companyData.name}
                      </div>
                      <div style={{ fontSize: '9.5px', color: '#64748B', marginTop: '1px' }}>
                        {operatorDisplay ? `Billing Executive • ${companyData.name}` : companyData.name}
                      </div>
                      <div style={{ marginTop: '16px', borderTop: '1px solid #94A3B8', paddingTop: '3px', fontSize: '9px', color: '#475569' }}>
                        Authorized Signatory
                      </div>
                    </div>
                  </div>

                </td>
              </tr>
            </tbody>

            {/* PRINT-ONLY SPACER SO BODY NEVER OVERLAPS FIXED FOOTER */}
            <tfoot className="invoice-print-tfoot">
              <tr>
                <td style={{ padding: 0 }}>
                  <div className="invoice-print-footer-spacer" style={{ height: 0 }} />
                </td>
              </tr>
            </tfoot>
          </table>

          {/* Admin-Configured Invoice Footer Advertisement Banner */}
          {COMPANY_INFO.invoiceFooterImage && (
            <div className="invoice-promo-banner" style={{ marginTop: '14px', borderTop: '1px dashed #CBD5E1', paddingTop: '10px', display: 'flex', justifyContent: footerJustify, alignItems: 'center', textAlign: footerAlign, breakInside: 'avoid', pageBreakInside: 'avoid' }}>
              <img
                src={COMPANY_INFO.invoiceFooterImage}
                alt="Promotional Banner"
                crossOrigin="anonymous"
                style={{
                  width: `${footerWidthPct}%`,
                  maxWidth: '100%',
                  height: 'auto',
                  maxHeight: `${footerHeightPx}px`,
                  objectFit: 'contain',
                  borderRadius: '6px',
                  display: 'block',
                  margin: footerMargin
                }}
              />
            </div>
          )}

          {/* FIXED EVERY-PAGE PRINT FOOTER (hidden on screen, pinned to bottom of every printed page) */}
          <div className="invoice-print-page-footer" style={{ display: 'none' }}>
            <span>
              <strong style={{ color: '#0056D2' }}>{companyData.name}</strong> • GSTIN: {companyData.gstin} • ISO 22241 &amp; IS 17042 Certified
            </span>
            <span>Subject to Odisha Jurisdiction • E. &amp; O.E.</span>
            <span style={{ color: '#0056D2', fontWeight: 700 }}>Invoice #{invNo}</span>
          </div>
        </div>
      </div>
    </Modal>
  );
};
