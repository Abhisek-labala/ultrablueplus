export const COMPANY_INFO = {
  brandName: "UltraBlue+",
  brand: "UltraBlue+ Diesel Exhaust Fluid (DEF)",
  name: "AYUSH GREEN ENERGY",
  tagline: "High-Purity Genuine DEF & Industrial Lubricants for Fleets",
  manufacturer: "Ayush Green Energy",
  proprietor: "Mr. Anil Kumar Nayak",
  plantAddress: "At- Guagan, Dist- Bhadrak, Odisha, Pin- 756101, India",
  salesHotline: "+91 9853675971",
  supportPhone: "+91 9853675971",
  email: "ayush.greenenergy1@gmail.com",
  portalUrl: "https://ultrablueplus.com",
  gstin: "21AABCU9603R1ZM",
  cin: "U23209OR2026PTC048912",
  state: "Odisha",
  stateCode: "21",
  defaultHsn: "31021000",
  defaultGstRate: 18,
  invoicePrefix: "INVOICE-",
  isStandard: "IS 17042 (PART 1): 2020",
  bisLicense: "CM/L-5200161078",
  invoiceFooterImage: "",
  invoiceFooterWidth: 100,
  invoiceFooterHeight: 120,
  invoiceFooterAlign: "center" as 'left' | 'center' | 'right',
  terms: [
    "Manufactured strictly adhering to ISO 22241-1 & BIS specifications.",
    "Keep sealed and store between -11°C and 30°C away from direct sunlight.",
    "Electronic GST invoice generated under Section 31 of CGST Act."
  ],
};

export const updateCompanyInfoCache = (serverData: any) => {
  if (!serverData || typeof serverData !== 'object') return COMPANY_INFO;
  const phone = serverData.phone ?? serverData.supportPhone ?? serverData.support_phone ?? COMPANY_INFO.supportPhone;
  Object.assign(COMPANY_INFO, {
    name: serverData.name ?? COMPANY_INFO.name,
    brand: serverData.brand ?? COMPANY_INFO.brand,
    brandName: serverData.brandName ?? serverData.brand_name ?? COMPANY_INFO.brandName,
    tagline: serverData.tagline ?? COMPANY_INFO.tagline,
    manufacturer: serverData.manufacturer ?? COMPANY_INFO.manufacturer,
    proprietor: serverData.proprietor ?? COMPANY_INFO.proprietor,
    plantAddress: serverData.plantAddress ?? serverData.plant_address ?? COMPANY_INFO.plantAddress,
    salesHotline: serverData.salesHotline ?? serverData.sales_hotline ?? phone,
    supportPhone: serverData.supportPhone ?? serverData.support_phone ?? phone,
    email: serverData.email ?? COMPANY_INFO.email,
    portalUrl: serverData.portalUrl ?? serverData.portal_url ?? COMPANY_INFO.portalUrl,
    gstin: serverData.gstin ?? COMPANY_INFO.gstin,
    cin: serverData.cin ?? COMPANY_INFO.cin,
    state: serverData.state ?? COMPANY_INFO.state,
    stateCode: serverData.stateCode ?? serverData.state_code ?? COMPANY_INFO.stateCode,
    defaultHsn: serverData.defaultHsn ?? serverData.default_hsn ?? COMPANY_INFO.defaultHsn,
    defaultGstRate: serverData.defaultGstRate ?? serverData.default_gst_rate ?? COMPANY_INFO.defaultGstRate,
    invoicePrefix: serverData.invoicePrefix ?? serverData.invoice_prefix ?? COMPANY_INFO.invoicePrefix,
    isStandard: serverData.isStandard ?? serverData.is_standard ?? COMPANY_INFO.isStandard,
    bisLicense: serverData.bisLicense ?? serverData.bis_license ?? COMPANY_INFO.bisLicense,
    invoiceFooterImage: serverData.invoiceFooterImage ?? serverData.invoice_footer_image ?? COMPANY_INFO.invoiceFooterImage ?? '',
    invoiceFooterWidth: Math.min(100, Math.max(20, Number(serverData.invoiceFooterWidth ?? serverData.invoice_footer_width ?? COMPANY_INFO.invoiceFooterWidth ?? 100) || 100)),
    invoiceFooterHeight: Math.min(240, Math.max(40, Number(serverData.invoiceFooterHeight ?? serverData.invoice_footer_height ?? COMPANY_INFO.invoiceFooterHeight ?? 120) || 120)),
    invoiceFooterAlign: ['left', 'center', 'right'].includes(String(serverData.invoiceFooterAlign ?? serverData.invoice_footer_align ?? COMPANY_INFO.invoiceFooterAlign ?? 'center').toLowerCase())
      ? String(serverData.invoiceFooterAlign ?? serverData.invoice_footer_align ?? COMPANY_INFO.invoiceFooterAlign ?? 'center').toLowerCase()
      : 'center',
    terms: Array.isArray(serverData.terms) && serverData.terms.length > 0 ? serverData.terms : COMPANY_INFO.terms,
  });
  return COMPANY_INFO;
};

// Helper to convert numbers to Indian Rupee Words (matching web)
export const numberToWords = (num: number): string => {
  const a = ['', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ', 'Ten ', 'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen '];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const n = ('000000000' + Math.floor(Number(num) || 0)).substr(-9).match(/^(\d{2})(\d{2})(\d{2})(\d{1})(\d{2})$/);
  if (!n) return '';
  let str = '';
  str += (Number(n[1]) !== 0) ? (a[Number(n[1])] || b[Number(n[1][0])] + ' ' + a[Number(n[1][1])]) + 'Crore ' : '';
  str += (Number(n[2]) !== 0) ? (a[Number(n[2])] || b[Number(n[2][0])] + ' ' + a[Number(n[2][1])]) + 'Lakh ' : '';
  str += (Number(n[3]) !== 0) ? (a[Number(n[3])] || b[Number(n[3][0])] + ' ' + a[Number(n[3][1])]) + 'Thousand ' : '';
  str += (Number(n[4]) !== 0) ? (a[Number(n[4])] || b[Number(n[4][0])] + ' ' + a[Number(n[4][1])]) + 'Hundred ' : '';
  str += (Number(n[5]) !== 0) ? ((str !== '') ? 'and ' : '') + (a[Number(n[5])] || b[Number(n[5][0])] + ' ' + a[Number(n[5][1])]) : '';
  return str ? str.trim() + ' Rupees Only' : 'Zero Rupees Only';
};
