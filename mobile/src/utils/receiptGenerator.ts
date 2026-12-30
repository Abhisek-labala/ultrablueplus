import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import axios from 'axios';
import { Alert, Linking } from 'react-native';
import { COMPANY_INFO, numberToWords, updateCompanyInfoCache } from '../config/companyInfo';
import { getApiBaseUrl } from '../config/constants';
import { SettingsAPI } from '../api';
import { BRAND_LOGO_DATA_URI, COMPANY_LOGO_DATA_URI } from './receiptLogos';

export const syncCompanyInfo = async (): Promise<string> => {
  try {
    const data = await SettingsAPI.getCompany();
    if (data) updateCompanyInfoCache(data);
  } catch {
    // Fallback cleanly to cached/default COMPANY_INFO when offline
  }
  try {
    const baseUrl = await getApiBaseUrl();
    return baseUrl.replace(/\/api\/?$/, '');
  } catch {
    return '';
  }
};

export const resolveInvoiceAssetUrl = (rawUrl: string | undefined, serverOrigin: string): string => {
  if (!rawUrl || !rawUrl.trim()) return '';
  const trimmed = rawUrl.trim();
  if (/^(data:|file:)/i.test(trimmed)) {
    return trimmed;
  }

  const cleanOrigin = serverOrigin ? serverOrigin.replace(/\/+$/, '') : '';

  // Rewrite localhost / 127.0.0.1 URLs saved from web admin to the mobile-reachable API server origin
  const localMatch = trimmed.match(/^https?:\/\/(127\.0\.0\.1|localhost)(?::\d+)?(\/.*)?$/i);
  if (localMatch) {
    const pathPart = localMatch[2] || '';
    return cleanOrigin ? `${cleanOrigin}${pathPart}` : trimmed;
  }

  if (/^https?:/i.test(trimmed)) {
    return trimmed;
  }

  if (!cleanOrigin) return trimmed;
  return trimmed.startsWith('/') ? `${cleanOrigin}${trimmed}` : `${cleanOrigin}/${trimmed}`;
};

const imageDataUriCache = new Map<string, string>();

const arrayBufferToBase64 = (buffer: ArrayBuffer): string => {
  const bytes = new Uint8Array(buffer);
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const chunks: string[] = [];
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const triplet = (a << 16) | (b << 8) | c;
    chunks.push(
      chars[(triplet >> 18) & 63] +
        chars[(triplet >> 12) & 63] +
        (i + 1 < bytes.length ? chars[(triplet >> 6) & 63] : '=') +
        (i + 2 < bytes.length ? chars[triplet & 63] : '=')
    );
  }
  return chunks.join('');
};

const inferImageMime = (url: string, headerType?: string): string => {
  if (headerType && /^image\//i.test(headerType)) {
    return headerType.split(';')[0].trim();
  }
  const clean = url.split('?')[0].toLowerCase();
  if (clean.endsWith('.png')) return 'image/png';
  if (clean.endsWith('.jpg') || clean.endsWith('.jpeg')) return 'image/jpeg';
  if (clean.endsWith('.gif')) return 'image/gif';
  if (clean.endsWith('.svg')) return 'image/svg+xml';
  return 'image/webp';
};

const fetchImageAsDataUri = async (url: string): Promise<string> => {
  if (!url) return '';
  if (/^data:/i.test(url)) return url;
  const cached = imageDataUriCache.get(url);
  if (cached) return cached;
  try {
    const res = await axios.get<ArrayBuffer>(url, {
      responseType: 'arraybuffer',
      timeout: 5000,
    });
    const rawContentType = res.headers?.['content-type'];
    const mime = inferImageMime(url, typeof rawContentType === 'string' ? rawContentType : undefined);
    const dataUri = `data:${mime};base64,${arrayBufferToBase64(res.data)}`;
    imageDataUriCache.set(url, dataUri);
    return dataUri;
  } catch {
    return url;
  }
};

interface ReceiptLogos {
  brandLogoUri: string;
  companyLogoUri: string;
  footerBannerUri?: string;
}

const resolveLogoDataUris = async (serverOrigin = ''): Promise<ReceiptLogos> => {
  const resolvedFooterUrl = resolveInvoiceAssetUrl(COMPANY_INFO.invoiceFooterImage, serverOrigin);
  const footerBannerUri = resolvedFooterUrl ? await fetchImageAsDataUri(resolvedFooterUrl) : '';
  return {
    brandLogoUri: BRAND_LOGO_DATA_URI,
    companyLogoUri: COMPANY_LOGO_DATA_URI,
    footerBannerUri,
  };
};

export interface InvoiceReceiptItem {
  name: string;
  sku?: string;
  batchNo?: string;
  batch_number?: string;
  hsn?: string;
  qty: number;
  unitPrice: number;
  total: number;
}

export interface InvoiceReceiptData {
  invoiceNumber: string;
  date: string;
  customerName: string;
  customerPhone: string;
  customerVehicleNumber?: string;
  customerGstin?: string;
  customerAddress?: string;
  shippingName?: string;
  shippingGstin?: string;
  shippingPhone?: string;
  shippingAddress?: string;
  transporterName?: string;
  vehicleNumber?: string;
  driverNumber?: string;
  operatorName?: string;
  depotLocation?: string;
  paymentMethod: string;
  paymentStatus?: string;
  discount?: number;
  items: InvoiceReceiptItem[];
  subtotal: number;
  taxable: number;
  cgst: number;
  sgst: number;
  grandTotal: number;
}

export const generateReceiptHtml = (
  data: InvoiceReceiptData,
  logos: ReceiptLogos = { brandLogoUri: '', companyLogoUri: '' }
): string => {
  const itemsRows = data.items
    .map(
      (item, idx) => {
        const qty = item.qty ?? (item as any).quantity ?? 1;

  return `
      <tr style="border-bottom: 1px solid #E2E8F0; background-color: ${idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC'}; page-break-inside: avoid;">
        <td style="padding: 5px 7px; color: #64748B; font-size: 10px; vertical-align: top;">${idx + 1}</td>
        <td style="padding: 5px 7px; vertical-align: top;">
          <strong style="color: #0F172A; font-size: 10.5px;">${item.name}</strong>
        </td>
        <td style="padding: 5px 7px; text-align: center; font-family: monospace; font-size: 10px; font-weight: 600; vertical-align: top; white-space: nowrap;">${item.hsn || COMPANY_INFO.defaultHsn || '31021000'}</td>
        <td style="padding: 5px 7px; text-align: center; font-weight: 800; color: #0369A1; font-size: 10.5px; vertical-align: top; white-space: nowrap;">${qty}</td>
        <td style="padding: 5px 7px; text-align: right; font-size: 10px; vertical-align: top; white-space: nowrap;">₹ ${item.unitPrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
        <td style="padding: 5px 7px; text-align: right; font-weight: 800; font-size: 10.5px; vertical-align: top; white-space: nowrap;">₹ ${item.total.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
      </tr>
    `;
      }
    )
    .join('');

  const defaultHalfGst = (Number(COMPANY_INFO.defaultGstRate) || 18) / 2;
  const cgstPercent = data.taxable > 0 ? Math.round((data.cgst / data.taxable) * 1000) / 10 : defaultHalfGst;
  const sgstPercent = data.taxable > 0 ? Math.round((data.sgst / data.taxable) * 1000) / 10 : defaultHalfGst;
  const amountInWords = numberToWords(data.grandTotal);
  const rawBreakdownTotal = data.taxable + data.cgst + data.sgst;
  const roundOffDiff = Math.round((data.grandTotal - rawBreakdownTotal) * 100) / 100;
  const roundOffRow =
    Math.abs(roundOffDiff) > 0.001
      ? `<tr>
           <td style="color: #64748B; padding: 2px 0;">Round Off:</td>
           <td style="text-align: right; color: ${roundOffDiff >= 0 ? '#16A34A' : '#D97706'};"><strong>${roundOffDiff >= 0 ? '+' : '-'} ₹ ${Math.abs(roundOffDiff).toFixed(2)}</strong></td>
         </tr>`
      : '';

  const footerBannerSrc = logos.footerBannerUri || COMPANY_INFO.invoiceFooterImage || '';
  const footerWidthPct = Math.min(100, Math.max(20, Number(COMPANY_INFO.invoiceFooterWidth ?? 100) || 100));
  const footerHeightPx = Math.min(240, Math.max(40, Number(COMPANY_INFO.invoiceFooterHeight ?? 120) || 120));
  const footerAlignRaw = String(COMPANY_INFO.invoiceFooterAlign || 'center').toLowerCase();
  const footerAlign = ['left', 'center', 'right'].includes(footerAlignRaw) ? footerAlignRaw : 'center';
  const footerJustify = footerAlign === 'left' ? 'flex-start' : (footerAlign === 'right' ? 'flex-end' : 'center');
  const footerMargin = footerAlign === 'left' ? '0 auto 0 0' : (footerAlign === 'right' ? '0 0 0 auto' : '0 auto');
  const escapeHtml = (val: string) =>
    val.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const rawVehicle = String(data.vehicleNumber || '').trim();
  const cleanVehicle = /^(counter sale|direct counter sale)$/i.test(rawVehicle) ? '' : rawVehicle;
  const hasTransporter = Boolean(data.transporterName || cleanVehicle || data.driverNumber);
  const hasShipping = Boolean(
    data.shippingName || data.shippingGstin || data.shippingPhone || data.shippingAddress
  );

  const transporterRowsHtml = [
    data.transporterName
      ? `<tr><td style="color: #64748B; width: 100px;">Transporter Name:</td><td><strong>${escapeHtml(data.transporterName)}</strong></td></tr>`
      : '',
    cleanVehicle
      ? `<tr><td style="color: #64748B; width: 100px;">Vehicle Number:</td><td><strong style="color: #0056D2; font-family: monospace; font-size: 12px;">${escapeHtml(cleanVehicle.toUpperCase())}</strong></td></tr>`
      : '',
    data.driverNumber
      ? `<tr><td style="color: #64748B; width: 100px;">Driver Number:</td><td><strong>${escapeHtml(data.driverNumber)}</strong></td></tr>`
      : '',
  ].join('');

  const shippingRowsHtml = [
    data.shippingName
      ? `<tr><td style="color: #64748B; width: 100px;">Name:</td><td><strong>${escapeHtml(data.shippingName)}</strong></td></tr>`
      : '',
    data.shippingGstin
      ? `<tr><td style="color: #64748B; width: 100px;">GSTIN:</td><td><strong style="font-family: monospace; color: #0056D2;">${escapeHtml(data.shippingGstin.toUpperCase())}</strong></td></tr>`
      : '',
    data.shippingPhone
      ? `<tr><td style="color: #64748B; width: 100px;">Phone No:</td><td><strong>${escapeHtml(data.shippingPhone)}</strong></td></tr>`
      : '',
    data.shippingAddress
      ? `<tr><td style="color: #64748B; width: 100px; vertical-align: top;">Shipping Address:</td><td><strong style="white-space: pre-line;">${escapeHtml(data.shippingAddress)}</strong></td></tr>`
      : '',
  ].join('');

  const singleExtraWidth = hasTransporter && hasShipping ? '49%' : '100%';
  const extraGridHtml =
    hasTransporter || hasShipping
      ? `
          <div class="info-grid">
            ${
              hasTransporter
                ? `<div class="info-panel" style="width: ${singleExtraWidth};">
                     <div class="info-panel-title">Transporter Details</div>
                     <table>${transporterRowsHtml}</table>
                   </div>`
                : ''
            }
            ${
              hasShipping
                ? `<div class="info-panel" style="width: ${singleExtraWidth};">
                     <div class="info-panel-title">Shipping Details</div>
                     <table>${shippingRowsHtml}</table>
                   </div>`
                : ''
            }
          </div>`
      : '';

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <title>${data.invoiceNumber}</title>
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
        <style>
          @page {
            size: A4 portrait;
            margin: 5mm 6mm;
          }
          * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body {
            background-color: #FFFFFF;
            color: #0F172A;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            padding: 0;
            font-size: 10px;
            line-height: 1.3;
          }
          .printable-invoice-container {
            border: 1.5px solid #0056D2;
            border-radius: 6px;
            padding: 10px 12px;
            background-color: #FFFFFF;
            width: 100%;
            max-width: 100%;
            min-height: 252mm;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            margin: 0 auto;
          }
          .invoice-main-body {
            flex-shrink: 0;
          }
          .invoice-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 12px;
            border-bottom: 2px solid #0056D2;
            padding-bottom: 8px;
            margin-bottom: 8px;
          }
          .invoice-header-left {
            flex: 0 0 calc(50% - 6px);
            width: calc(50% - 6px);
            max-width: calc(50% - 6px);
          }
          .brand-title {
            font-size: 12px;
            font-weight: 800;
            color: #15803D;
            letter-spacing: -0.01em;
            line-height: 1.2;
            margin-top: 3px;
          }
          .statutory-box {
            text-align: right;
            font-size: 10.5px;
            color: #334155;
            background-color: #F8FAFC;
            padding: 8px 12px;
            border-radius: 6px;
            border: 1px solid #E2E8F0;
          }
          .stamp-band {
            display: flex;
            justify-content: space-between;
            align-items: center;
            background-color: #0056D2 !important;
            color: #FFFFFF !important;
            padding: 5px 10px;
            border-radius: 4px;
            margin-bottom: 8px;
          }
          .stamp-band-title {
            font-size: 11px;
            font-weight: 900;
            letter-spacing: 0.05em;
            text-transform: uppercase;
            color: #FFFFFF !important;
          }
          .stamp-badge {
            background-color: #FFFFFF !important;
            color: #0056D2 !important;
            padding: 2px 8px;
            border-radius: 10px;
            font-size: 9.5px;
            font-weight: 800;
          }
          .info-grid {
            display: flex;
            justify-content: space-between;
            align-items: stretch;
            gap: 10px;
            margin-bottom: 10px;
          }
          .info-panel {
            width: 49%;
            border: 1px solid #E2E8F0;
            border-radius: 6px;
            padding: 8px 10px;
            background-color: #F8FAFC;
            font-size: 10px;
          }
          .info-panel td {
            padding: 1.5px 0;
            vertical-align: top;
          }
          .info-panel-title {
            font-size: 9.5px;
            font-weight: 800;
            color: #0056D2;
            text-transform: uppercase;
            border-bottom: 1px solid #E2E8F0;
            padding-bottom: 3px;
            margin-bottom: 4px;
          }
          table {
            width: 100%;
            border-collapse: collapse;
          }
          .table-container {
            border: 1px solid #CBD5E1;
            border-radius: 4px;
            overflow: hidden;
            margin-bottom: 8px;
          }
          .table-header {
            background-color: #0056D2 !important;
            color: #FFFFFF !important;
            font-size: 9.5px;
            text-transform: uppercase;
            letter-spacing: 0.04em;
          }
          .table-header th {
            padding: 5px 7px;
            background-color: #0056D2 !important;
            color: #FFFFFF !important;
          }
          .summary-grid {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            gap: 12px;
            border-top: 1px solid #CBD5E1;
            padding-top: 10px;
            page-break-inside: avoid;
          }
          .summary-col-left {
            width: 49%;
          }
          .summary-col-right {
            width: 49%;
          }
          .words-box {
            font-size: 10px;
            font-weight: 800;
            color: #0F172A;
            background-color: #F8FAFC;
            padding: 6px 8px;
            border-radius: 6px;
            border: 1px solid #E2E8F0;
            margin-top: 3px;
          }
          .total-highlight {
            display: flex;
            justify-content: space-between;
            align-items: center;
            background-color: #0056D2 !important;
            color: #FFFFFF !important;
            padding: 6px 10px;
            border-radius: 6px;
            margin-top: 4px;
          }
          .footer-row {
            margin-top: 10px;
            border-top: 1.5px solid #0056D2;
            padding-top: 7px;
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
            font-size: 9px;
            color: #64748B;
            page-break-inside: avoid;
          }
          .promo-banner-area {
            flex: 1;
            display: flex;
            align-items: center;
            justify-content: ${footerJustify};
            margin-top: 10px;
            border-top: 1px dashed #CBD5E1;
            padding-top: 8px;
            text-align: ${footerAlign};
            page-break-inside: avoid;
          }
          .print-bottom-strip {
            margin-top: 8px;
            padding-top: 6px;
            border-top: 1.5px solid #0056D2;
            display: flex;
            justify-content: space-between;
            align-items: center;
            font-size: 8.5px;
            color: #475569;
            flex-shrink: 0;
            page-break-inside: avoid;
          }
        </style>
      </head>
      <body>
        <div class="printable-invoice-container">
          <div class="invoice-main-body">
          <!-- Single-Row Header: Left 50% Logo (aligned with Invoice Info) | Right GST Details -->
          <div class="invoice-header">
            <div class="invoice-header-left">
              ${
                logos.brandLogoUri
                  ? `<img src="${logos.brandLogoUri}" alt="${COMPANY_INFO.brandName}" style="width: 100%; height: auto; display: block;" />`
                  : `<div class="brand-title" style="color: #0056D2;">${COMPANY_INFO.brandName}</div>`
              }
              <div class="brand-title">${COMPANY_INFO.name}</div>
            </div>
            <div class="statutory-box" style="border-radius: 8px; padding: 10px 14px; min-width: 210px;">
              <div><span style="color: #64748B;">GSTIN:</span> <strong style="font-family: monospace; color: #0056D2; font-size: 12px;">${COMPANY_INFO.gstin}</strong></div>
              <div style="color: #64748B; font-size: 10px; margin-top: 4px;">Helpline: ${COMPANY_INFO.supportPhone}</div>
              <div style="color: #64748B; font-size: 10px;">Email: ${COMPANY_INFO.email}</div>
              ${COMPANY_INFO.portalUrl ? `<div style="color: #64748B; font-size: 10px;">Website: ${COMPANY_INFO.portalUrl.replace(/^https?:\/\//i, '').replace(/\/$/, '')}</div>` : ''}
            </div>
          </div>

          <!-- Title Stamp Band -->
          <div class="stamp-band">
            <span class="stamp-band-title">TAX INVOICE &amp; DISPENSING SLIP</span>
            <span class="stamp-badge">&#10003; ORIGINAL FOR RECIPIENT</span>
          </div>

          <!-- Info Grid -->
          <div class="info-grid">
            <div class="info-panel">
              <div class="info-panel-title">Invoice & Dispensing Info</div>
              <table>
                <tr>
                  <td style="color: #64748B; width: 100px;">Invoice No:</td>
                  <td><strong style="color: #0056D2; font-family: monospace; font-size: 12px;">${data.invoiceNumber}</strong></td>
                </tr>
                <tr>
                  <td style="color: #64748B;">Date & Time:</td>
                  <td><strong>${data.date}</strong></td>
                </tr>
                <tr>
                  <td style="color: #64748B;">Depot / Hub:</td>
                  <td><strong>${data.depotLocation || 'Central Plant Depot'}</strong></td>
                </tr>
                <tr>
                  <td style="color: #64748B;">GSTIN:</td>
                  <td><strong style="font-family: monospace; color: #0056D2;">${COMPANY_INFO.gstin}</strong></td>
                </tr>
                <tr>
                  <td style="color: #64748B; vertical-align: top;">Address:</td>
                  <td><strong>Basudevpur, Bhadrak, Odisha, 756125</strong></td>
                </tr>
              </table>
            </div>

            <div class="info-panel">
              <div class="info-panel-title">Billed To / Recipient Details</div>
              <table>
                <tr>
                  <td style="color: #64748B; width: 100px;">Customer Name:</td>
                  <td><strong style="color: #0F172A;">${escapeHtml(data.customerName)}</strong></td>
                </tr>
                <tr>
                  <td style="color: #64748B;">Mobile / Phone:</td>
                  <td><strong>${escapeHtml(data.customerPhone || '—')}</strong></td>
                </tr>
                ${data.customerVehicleNumber && !/^(counter sale|direct counter sale)$/i.test(data.customerVehicleNumber.trim()) ? `
                <tr>
                  <td style="color: #64748B;">Vehicle No:</td>
                  <td><strong style="font-family: monospace; color: #0056D2;">${escapeHtml(data.customerVehicleNumber.trim().toUpperCase())}</strong></td>
                </tr>` : ''}
                ${data.customerGstin ? `
                <tr>
                  <td style="color: #64748B;">GSTIN:</td>
                  <td><strong style="font-family: monospace; color: #0056D2;">${escapeHtml(data.customerGstin.toUpperCase())}</strong></td>
                </tr>` : ''}
                ${data.customerAddress ? `
                <tr>
                  <td style="color: #64748B;">Billing Address:</td>
                  <td><strong style="white-space: pre-line;">${escapeHtml(data.customerAddress)}</strong></td>
                </tr>` : ''}
                <tr>
                  <td style="color: #64748B;">Payment Mode:</td>
                  <td><strong style="color: #059669;">${escapeHtml(data.paymentMethod)}</strong></td>
                </tr>
                <tr>
                  <td style="color: #64748B;">Payment Status:</td>
                  <td><span style="background-color: #DCFCE7; color: #166534; padding: 1px 6px; border-radius: 4px; font-weight: 800; font-size: 9.5px;">${escapeHtml(data.paymentStatus || 'PAID (100% SETTLED)')}</span></td>
                </tr>
              </table>
            </div>
          </div>
          ${extraGridHtml}

          <!-- Items Table -->
          <div class="table-container">
            <table style="table-layout: fixed; width: 100%;">
              <thead>
                <tr class="table-header">
                  <th style="text-align: left; width: 26px;">#</th>
                  <th style="text-align: left;">Description of Goods / Packaging</th>
                  <th style="text-align: center; width: 68px;">HSN Code</th>
                  <th style="text-align: center; width: 46px;">Qty</th>
                  <th style="text-align: right; width: 86px;">Rate/Unit (₹)</th>
                  <th style="text-align: right; width: 92px;">Total Value (₹)</th>
                </tr>
              </thead>
              <tbody>
                ${itemsRows}
              </tbody>
            </table>
          </div>

          <!-- Summary & Totals -->
          <div class="summary-grid">
            <div class="summary-col-left">
              <div style="color: #64748B; font-size: 10px;">Invoice Amount (in words):</div>
              <div class="words-box">${amountInWords}</div>
              <div style="margin-top: 12px; display: flex; align-items: center; gap: 12px; background-color: #FFFFFF; padding: 8px 12px; border-radius: 6px; border: 1px solid #E2E8F0;">
                ${
                  logos.companyLogoUri
                    ? `<img src="${logos.companyLogoUri}" alt="${COMPANY_INFO.manufacturer}" style="height: 52px; width: auto; object-fit: contain; border-radius: 4px; flex-shrink: 0;" />`
                    : ''
                }
                <div style="font-size: 10px; color: #475569; line-height: 1.4;">
                  <strong style="font-size: 11.5px; color: #15803D; display: block; margin-bottom: 2px;">
                    ${COMPANY_INFO.manufacturer}
                  </strong>
                  <span>Manufacturer of Genuine DEF &bull; ISO 22241 &amp; BIS Certified AUS 32 Fleet Solution</span>
                </div>
              </div>
            </div>

            <div class="summary-col-right">
              <table style="width: 100%; font-size: 10.5px;">
                <tr>
                  <td style="color: #64748B; padding: 2px 0;">Gross Subtotal:</td>
                  <td style="text-align: right;"><strong>₹ ${data.subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></td>
                </tr>
                ${data.discount && data.discount > 0 ? `
                <tr style="color: #16A34A; font-weight: bold;">
                  <td style="padding: 2px 0;">Counter Discount:</td>
                  <td style="text-align: right;">- ₹ ${data.discount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                </tr>` : ''}
                <tr style="border-top: 1px dashed #CBD5E1;">
                  <td style="color: #64748B; padding: 3px 0;">Total Taxable Value:</td>
                  <td style="text-align: right;"><strong>₹ ${data.taxable.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></td>
                </tr>
                <tr>
                  <td style="color: #64748B; padding: 2px 0;">Central GST (CGST @ ${cgstPercent}%):</td>
                  <td style="text-align: right;"><strong>₹ ${data.cgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></td>
                </tr>
                <tr>
                  <td style="color: #64748B; padding: 2px 0;">State GST (SGST @ ${sgstPercent}%):</td>
                  <td style="text-align: right;"><strong>₹ ${data.sgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></td>
                </tr>
                ${roundOffRow}
              </table>

              <div class="total-highlight">
                <span style="font-weight: 900; text-transform: uppercase;">Grand Total (INR):</span>
                <span style="font-size: 16px; font-weight: 900;">₹ ${data.grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
            </div>
          </div>

          <!-- Footer -->
          <div class="footer-row">
            <div style="max-width: 420px;">
              <strong>Statutory Declaration:</strong> We declare that this invoice shows actual price of the goods described and all particulars are true and correct.<br />
              <span style="color: #0056D2; font-weight: 600;">This is a computer-generated tax invoice verified by ${COMPANY_INFO.name} billing engine.</span>
            </div>
            <div style="text-align: right; min-width: 160px;">
              <div style="color: #0056D2; font-weight: 800; font-size: 12px;">${data.operatorName || COMPANY_INFO.name}</div>
              <div style="font-size: 9.5px; color: #64748B; margin-top: 1px;">${data.operatorName ? `Billing Executive &bull; ${COMPANY_INFO.name}` : COMPANY_INFO.name}</div>
              <div style="margin-top: 16px; border-top: 1px solid #94A3B8; padding-top: 3px; font-size: 9px; color: #475569;">
                Authorized Signatory
              </div>
            </div>
          </div>
          </div>

          ${footerBannerSrc ? `
          <div class="promo-banner-area">
            <img src="${footerBannerSrc}" alt="Promotional Banner" style="width: ${footerWidthPct}%; max-width: 100%; height: auto; max-height: ${footerHeightPx}px; object-fit: contain; border-radius: 6px; display: block; margin: ${footerMargin};" />
          </div>` : ''}

          <div class="print-bottom-strip">
            <span><strong style="color: #0056D2;">${COMPANY_INFO.name}</strong> &bull; GSTIN: ${COMPANY_INFO.gstin} &bull; ISO 22241 &amp; IS 17042 Certified</span>
            <span>Subject to Odisha Jurisdiction &bull; E. &amp; O.E.</span>
            <span style="color: #0056D2; font-weight: 700;">Invoice #${data.invoiceNumber}</span>
          </div>
        </div>
      </body>
    </html>
  `;
};

// Generates the exact WhatsApp Invoice text matching web
export const generateWhatsAppText = (data: InvoiceReceiptData): string => {
  const itemsText = data.items
    .map(
      (it, idx) => {
        return `${idx + 1}. *${it.name}*\n   Qty: ${it.qty} | Rate: ₹${it.unitPrice.toFixed(2)} | Total: ₹${it.total.toFixed(2)}`;
      }
    )
    .join('\n');

  const rawBreakdownTotal = data.taxable + data.cgst + data.sgst;
  const roundOffDiff = Math.round((data.grandTotal - rawBreakdownTotal) * 100) / 100;
  const roundOffLine =
    Math.abs(roundOffDiff) > 0.001
      ? `• Round Off: ${roundOffDiff >= 0 ? '+' : '-'}₹${Math.abs(roundOffDiff).toFixed(2)}`
      : '';

  const rawVeh = String(data.vehicleNumber || '').trim();
  const cleanVeh = /^(counter sale|direct counter sale)$/i.test(rawVeh) ? '' : rawVeh;

  return [
    `🧾 *GST TAX INVOICE & DISPENSING SLIP*`,
    `*${COMPANY_INFO.brandName}* — ${COMPANY_INFO.name}`,
    `GSTIN: ${COMPANY_INFO.gstin}`,
    `Plant: ${COMPANY_INFO.plantAddress}`,
    `----------------------------------------`,
    `*Invoice No:* #${data.invoiceNumber}`,
    `*Date & Time:* ${data.date}`,
    `*Customer Name:* ${data.customerName || 'Valued Customer'}`,
    data.customerPhone ? `*Mobile:* ${data.customerPhone}` : '',
    data.customerVehicleNumber && !/^(counter sale|direct counter sale)$/i.test(data.customerVehicleNumber.trim())
      ? `*Vehicle No:* ${data.customerVehicleNumber.trim().toUpperCase()}`
      : '',
    data.customerGstin ? `*Customer GSTIN:* ${data.customerGstin.toUpperCase()}` : '',
    data.customerAddress ? `*Billing Address:* ${data.customerAddress}` : '',
    data.transporterName ? `*Transporter Name:* ${data.transporterName}` : '',
    cleanVeh ? `*Vehicle Number:* ${cleanVeh.toUpperCase()}` : '',
    data.driverNumber ? `*Driver Number:* ${data.driverNumber}` : '',
    data.shippingName ? `*Shipping Name:* ${data.shippingName}` : '',
    data.shippingGstin ? `*Shipping GSTIN:* ${data.shippingGstin.toUpperCase()}` : '',
    data.shippingPhone ? `*Shipping Phone:* ${data.shippingPhone}` : '',
    data.shippingAddress ? `*Shipping Address:* ${data.shippingAddress}` : '',
    data.depotLocation ? `*Depot / Hub:* ${data.depotLocation}` : '',
    data.operatorName ? `*POS Terminal:* ${data.operatorName}` : '',
    `*Payment Mode:* ${data.paymentMethod} (${data.paymentStatus || 'PAID'})`,
    `----------------------------------------`,
    `*DESCRIPTION OF GOODS / PACKAGING:*`,
    itemsText,
    `----------------------------------------`,
    `*BILLING & TAX BREAKDOWN:*`,
    `• Gross Subtotal: ₹${data.subtotal.toFixed(2)}`,
    data.discount && data.discount > 0 ? `• Counter Discount: -₹${data.discount.toFixed(2)}` : '',
    `• Total Taxable Value: ₹${data.taxable.toFixed(2)}`,
    `• Central GST (CGST @ 9%): ₹${data.cgst.toFixed(2)}`,
    `• State GST (SGST @ 9%): ₹${data.sgst.toFixed(2)}`,
    roundOffLine,
    `*👉 GRAND TOTAL (INR): ₹${data.grandTotal.toFixed(2)}*`,
    `----------------------------------------`,
    `✅ *ISO 22241 & IS 17042 Certified Genuine DEF*`,
    `Statutory: Computer-generated invoice verified by ${COMPANY_INFO.name} billing engine.`,
    `📞 Helpline: ${COMPANY_INFO.supportPhone}`,
  ]
    .filter(Boolean)
    .join('\n');
};

const A4_PRINT_OPTIONS = {
  width: 595,
  height: 842,
  margins: { top: 14, right: 16, bottom: 14, left: 16 },
};

export const printReceiptDirect = async (data: InvoiceReceiptData): Promise<void> => {
  try {
    const serverOrigin = await syncCompanyInfo();
    const logos = await resolveLogoDataUris(serverOrigin);
    const html = generateReceiptHtml(data, logos);
    await Print.printAsync({ html, ...A4_PRINT_OPTIONS });
  } catch (error: any) {
    Alert.alert('Printing Error', error?.message || 'Failed to open print dialog');
  }
};

export const printOrShareReceipt = async (data: InvoiceReceiptData): Promise<void> => {
  try {
    const serverOrigin = await syncCompanyInfo();
    const logos = await resolveLogoDataUris(serverOrigin);
    const html = generateReceiptHtml(data, logos);
    const { uri } = await Print.printToFileAsync({ html, ...A4_PRINT_OPTIONS });
    let shareUri = uri;
    const safeInvoiceNo = (data.invoiceNumber || 'Invoice').replace(/[^a-zA-Z0-9._-]/g, '_');
    const dir = FileSystem.cacheDirectory || FileSystem.documentDirectory;
    if (dir) {
      const targetUri = `${dir}${safeInvoiceNo}.pdf`;
      try {
        const existing = await FileSystem.getInfoAsync(targetUri);
        if (existing.exists) {
          await FileSystem.deleteAsync(targetUri, { idempotent: true });
        }
        await FileSystem.moveAsync({ from: uri, to: targetUri });
        shareUri = targetUri;
      } catch {
        shareUri = uri;
      }
    }

    const isAvailable = await Sharing.isAvailableAsync();
    if (isAvailable) {
      await Sharing.shareAsync(shareUri, {
        UTI: '.pdf',
        mimeType: 'application/pdf',
        dialogTitle: `${data.invoiceNumber}.pdf`,
      });
    } else {
      await Print.printAsync({ html, ...A4_PRINT_OPTIONS });
    }
  } catch (error: any) {
    Alert.alert('Printing Error', error?.message || 'Failed to print or share PDF');
  }
};

export const shareViaWhatsAppDirect = async (data: InvoiceReceiptData): Promise<void> => {
  await syncCompanyInfo();
  const text = generateWhatsAppText(data);
  const cleanPhone = (data.customerPhone || '').replace(/\D/g, '');
  const targetPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;

  const url = targetPhone.length >= 10
    ? `whatsapp://send?phone=${targetPhone}&text=${encodeURIComponent(text)}`
    : `whatsapp://send?text=${encodeURIComponent(text)}`;

  const canOpen = await Linking.canOpenURL(url).catch(() => false);
  if (canOpen) {
    await Linking.openURL(url);
  } else {
    // Fallback to web link
    const webUrl = `https://wa.me/${targetPhone}?text=${encodeURIComponent(text)}`;
    await Linking.openURL(webUrl).catch(() => {
      Alert.alert('WhatsApp Unavailable', 'Could not open WhatsApp on this device.');
    });
  }
};
