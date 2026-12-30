// ULTRABLUE+ ENTERPRISE COMPANY PROFILE & SETTINGS
// Defaults backed by Admin Settings (/api/settings/company) and .env

export const DEFAULT_COMPANY_INFO = {
  brandName: "UltraBlue+",
  brand: "UltraBlue+ Diesel Exhaust Fluid (DEF)",
  name: "AYUSH GREEN ENERGY",
  tagline: "High-Purity Genuine DEF & Industrial Lubricants for Fleets",
  manufacturer: "Ayush Green Energy",
  proprietor: "Mr. Anil Kumar Nayak",
  serviceProvider: "N&L Tech Solutions",
  plantAddress: "At- Guagan, Dist- Bhadrak, Odisha, Pin- 756101, India",
  salesHotline: "+91 9853675971",
  supportPhone: "+91 9853675971",
  phone: "+91 9853675971",
  email: "ayush.greenenergy1@gmail.com",
  portalUrl: "https://ultrablueplus.com",
  gstin: "21AABCU9603R1ZM",
  cin: "U23209OR2026PTC048912",
  state: "Odisha",
  stateCode: "21",
  defaultHsn: "31021000",
  defaultGstRate: 18,
  invoicePrefix: "INVOICE-",
  invoiceNextNumber: 1,
  nextInvoicePreview: "",
  isStandard: "IS 17042 (PART 1): 2020",
  bisLicense: "CM/L-5200161078",
  invoiceFooterImage: "",
  invoiceFooterWidth: 100,
  invoiceFooterHeight: 120,
  invoiceFooterAlign: "center",
  terms: [
    "Manufactured strictly adhering to ISO 22241-1 & BIS specifications.",
    "Keep sealed and store between -11°C and 30°C away from direct sunlight.",
    "Electronic GST invoice generated under Section 31 of CGST Act."
  ],
  certifications: [
    { title: "ISO 22241-1", desc: "Automotive Grade AUS 32 Purity Standard" },
    { title: "BIS / ISI Licensed", desc: "IS 17042 (PART 1): 2020 • CM/L-5200161078" },
    { title: "BS-VI & Euro-VI", desc: "Complete SCR Emission Compliance" },
    { title: "100% Batch Tested", desc: "COA (Certificate of Analysis) per Batch" }
  ],
  stats: {
    litresSupplied: "50M+ Litres",
    b2bClients: "500+ Fleets",
    dispatchUptime: "24/7 Dispatch",
    qualityIndex: "99.98% Purity"
  }
};

export const COMPANY_INFO = { ...DEFAULT_COMPANY_INFO };

const listeners = new Set();

export const subscribeCompanyInfo = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export const updateCompanyInfoCache = (serverData) => {
  if (!serverData || typeof serverData !== 'object') return COMPANY_INFO;

  const isStd = serverData.isStandard ?? serverData.is_standard ?? COMPANY_INFO.isStandard;
  const bisLic = serverData.bisLicense ?? serverData.bis_license ?? COMPANY_INFO.bisLicense;
  const phone = serverData.phone ?? serverData.supportPhone ?? serverData.support_phone ?? COMPANY_INFO.phone;

  const mapped = {
    name: serverData.name ?? COMPANY_INFO.name,
    brand: serverData.brand ?? COMPANY_INFO.brand,
    brandName: serverData.brandName ?? serverData.brand_name ?? COMPANY_INFO.brandName,
    tagline: serverData.tagline ?? COMPANY_INFO.tagline,
    manufacturer: serverData.manufacturer ?? COMPANY_INFO.manufacturer,
    proprietor: serverData.proprietor ?? COMPANY_INFO.proprietor,
    serviceProvider: serverData.serviceProvider ?? serverData.service_provider ?? COMPANY_INFO.serviceProvider,
    plantAddress: serverData.plantAddress ?? serverData.plant_address ?? COMPANY_INFO.plantAddress,
    phone,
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
    invoiceNextNumber: Number(serverData.invoiceNextNumber ?? serverData.invoice_next_number ?? COMPANY_INFO.invoiceNextNumber ?? 1),
    nextInvoicePreview: serverData.nextInvoicePreview ?? serverData.next_invoice_preview ?? COMPANY_INFO.nextInvoicePreview ?? '',
    isStandard: isStd,
    bisLicense: bisLic,
    invoiceFooterImage: serverData.invoiceFooterImage ?? serverData.invoice_footer_image ?? COMPANY_INFO.invoiceFooterImage ?? '',
    invoiceFooterWidth: Math.min(100, Math.max(20, Number(serverData.invoiceFooterWidth ?? serverData.invoice_footer_width ?? COMPANY_INFO.invoiceFooterWidth ?? 100) || 100)),
    invoiceFooterHeight: Math.min(240, Math.max(40, Number(serverData.invoiceFooterHeight ?? serverData.invoice_footer_height ?? COMPANY_INFO.invoiceFooterHeight ?? 120) || 120)),
    invoiceFooterAlign: ['left', 'center', 'right'].includes(String(serverData.invoiceFooterAlign ?? serverData.invoice_footer_align ?? COMPANY_INFO.invoiceFooterAlign ?? 'center').toLowerCase())
      ? String(serverData.invoiceFooterAlign ?? serverData.invoice_footer_align ?? COMPANY_INFO.invoiceFooterAlign ?? 'center').toLowerCase()
      : 'center',
    terms: Array.isArray(serverData.terms) && serverData.terms.length > 0 ? serverData.terms : COMPANY_INFO.terms,
    certifications: [
      { title: "ISO 22241-1", desc: "Automotive Grade AUS 32 Purity Standard" },
      { title: "BIS / ISI Licensed", desc: `${isStd} • ${bisLic}` },
      { title: "BS-VI & Euro-VI", desc: "Complete SCR Emission Compliance" },
      { title: "100% Batch Tested", desc: "COA (Certificate of Analysis) per Batch" }
    ]
  };

  Object.assign(COMPANY_INFO, mapped);
  listeners.forEach((fn) => {
    try {
      fn({ ...COMPANY_INFO });
    } catch {
      // ignore subscriber errors
    }
  });
  return COMPANY_INFO;
};
