import { apiClient } from './client';

export interface User {
  id: string | number;
  name: string;
  email: string;
  role: 'admin' | 'distributor' | 'operator' | 'vendor';
  phone?: string;
  organization?: string;
  status?: string;
}

export interface ProductVariant {
  sku: string;
  size: string;
  mrp: number;
  distributorPrice: number;
  gstRate: number;
  isGstInclusive: boolean;
}

export interface Product {
  id: string | number;
  name: string;
  category: string;
  capacity?: string;
  mrp: number;
  distributorPrice: number;
  gstRate: number;
  isGstInclusive: boolean;
  packVariants?: ProductVariant[];
  description?: string;
  bestFor?: string;
  badge?: string;
  imageUrl?: string;
  isActive?: boolean;
}

export interface DistributorOrder {
  id: string | number;
  order_number: string;
  invoice_id?: string;
  invoice_number?: string;
  distributor_name: string;
  distributor_company: string;
  distributor_phone: string;
  distributor_gstin?: string;
  distributor_address?: string;
  total_estimated_value?: number;
  total_amount?: number;
  status: string;
  created_at: string;
  items?: Array<{
    product_name: string;
    pack_size: string;
    quantity: number;
    unit_price: number;
    line_total?: number;
    total?: number;
  }>;
}

export interface InvoiceItem {
  sku: string;
  product_name: string;
  batch_number?: string;
  qty?: number;
  quantity?: number;
  unit_price: number;
  gst_rate: number;
  line_total: number;
}

export interface Invoice {
  id: string | number;
  invoice_number: string;
  customer_name: string;
  customer_phone: string;
  customer_vehicle_number?: string;
  customer_gstin?: string;
  customer_address?: string;
  shipping_name?: string;
  shipping_gstin?: string;
  shipping_phone?: string;
  shipping_address?: string;
  transporter_name?: string;
  vehicle_number?: string;
  driver_number?: string;
  operator_name?: string;
  location_name?: string;
  subtotal?: number;
  discount_amount?: number;
  taxable_amount?: number;
  cgst_amount?: number;
  sgst_amount?: number;
  grand_total?: number;
  total_amount?: number;
  gst_amount?: number;
  payment_method: string;
  payment_status?: string;
  created_at: string;
  items?: InvoiceItem[];
}

export interface InventoryItem {
  id: string | number;
  location_id?: string;
  product_id?: string | number;
  product_name: string;
  image_url?: string;
  sku: string;
  pack_size?: string;
  batch_number?: string;
  mfg_date?: string;
  expiry_date?: string;
  available_stock?: number;
  reserved_stock?: number;
  min_threshold?: number;
  stock_litres?: number;
  stock_units?: number;
  location_name?: string;
}

// ----------------------------------------------------
// 1. AUTH API
// ----------------------------------------------------
export const AuthAPI = {
  login: async (email: string, password: string, role?: string) => {
    const res = await apiClient.post('/auth/login', { email, password, role });
    return res.data;
  },
  register: async (payload: {
    fullName: string;
    email: string;
    password: string;
    role: 'vendor' | 'operator' | 'distributor';
    companyName: string;
    phone: string;
    gstin?: string | null;
    location?: string | null;
    address?: string | null;
    business_type?: string | null;
    registration_date?: string | null;
    pan_no?: string | null;
    pincode?: string | null;
    gst_status?: string | null;
  }) => {
    const res = await apiClient.post('/auth/register', payload);
    return res.data;
  },
  getMe: async () => {
    const res = await apiClient.get('/auth/me');
    return res.data;
  },
  logout: async () => {
    try {
      await apiClient.post('/auth/logout');
    } catch {
      // Ignore network errors on logout
    }
  },
};

// ----------------------------------------------------
// 2. PRODUCTS API
// ----------------------------------------------------
export const ProductAPI = {
  getAll: async (): Promise<Product[]> => {
    const res = await apiClient.get('/products');
    const raw = res.data?.data || res.data || [];
    return raw.map((p: any) => ({
      id: p.id,
      name: p.name,
      category: p.category || p.category_name || 'DEF',
      capacity: p.capacity || '',
      mrp: parseFloat(p.mrp) || 0,
      distributorPrice: parseFloat(p.distributor_price) || 0,
      gstRate: parseFloat(p.gst_rate) || 18,
      isGstInclusive: p.is_gst_inclusive !== undefined ? Boolean(p.is_gst_inclusive) : true,
      description: p.description || p.best_for || '',
      bestFor: p.best_for || p.description || '',
      badge: p.badge || '',
      imageUrl: p.image_url || p.imageUrl || '',
      isActive: p.is_active !== undefined ? Boolean(p.is_active) : true,
      packVariants: (p.pack_variants || []).map((v: any) => ({
        sku: v.sku,
        size: v.pack_size || p.capacity || 'Standard',
        mrp: parseFloat(v.standard_mrp) || 0,
        distributorPrice: parseFloat(v.distributor_base_price) || 0,
        gstRate: parseFloat(p.gst_rate) || 18,
        isGstInclusive: p.is_gst_inclusive !== undefined ? Boolean(p.is_gst_inclusive) : true,
      })),
    }));
  },
};

// ----------------------------------------------------
// 3. DISTRIBUTOR API
// ----------------------------------------------------
export const DistributorAPI = {
  getOrders: async (params?: { distributor_id?: string | number; phone?: string }) => {
    const res = await apiClient.get('/distributor-orders', { params });
    return res.data?.data || res.data || [];
  },
  getApprovedOrders: async (): Promise<DistributorOrder[]> => {
    const res = await apiClient.get('/distributor-orders', { params: { status: 'APPROVED' } });
    return res.data?.data || res.data || [];
  },
  createOrder: async (orderData: {
    distributor_id?: string | number;
    distributor_name: string;
    distributor_company: string;
    distributor_phone: string;
    distributor_email?: string;
    distributor_gstin?: string;
    delivery_city?: string;
    delivery_state?: string;
    order_notes?: string;
    items: Array<{
      product_id: string | number;
      sku: string;
      product_name: string;
      pack_size: string;
      quantity: number;
      unit_price: number;
    }>;
  }) => {
    const res = await apiClient.post('/distributor-orders', orderData);
    return res.data;
  },
  getCreditLedger: async (distributorId: string | number) => {
    const res = await apiClient.get(`/distributors/${distributorId}/credit-ledger`);
    return res.data;
  },
  verifyGst: async (gstin: string) => {
    const res = await apiClient.get(`/gst/verify/${gstin}`);
    return res.data;
  },
  getInvoiceByNumber: async (invoiceNumber: string): Promise<Invoice | null> => {
    const res = await apiClient.get('/invoices', { params: { search: invoiceNumber } });
    const list: Invoice[] = res.data?.data || res.data || [];
    return list.find((inv) => inv.invoice_number === invoiceNumber) || list[0] || null;
  },
};

// ----------------------------------------------------
// 4. SALES OPERATOR API
// ----------------------------------------------------
export const OperatorAPI = {
  createInvoice: async (invoiceData: {
    customer_name: string;
    customer_phone: string;
    customer_vehicle_number?: string | null;
    customer_gstin?: string | null;
    customer_address?: string | null;
    shipping_name?: string | null;
    shipping_gstin?: string | null;
    shipping_phone?: string | null;
    shipping_address?: string | null;
    transporter_name?: string | null;
    vehicle_number?: string | null;
    driver_number?: string | null;
    location_id: string;
    operator_name?: string;
    payment_method?: 'CASH' | 'UPI' | 'CREDIT' | 'CARD';
    items: Array<{
      sku: string;
      product_name?: string;
      qty: number;
      unit_price?: number;
    }>;
  }) => {
    const res = await apiClient.post('/invoices/create', invoiceData);
    return res.data;
  },
  getInvoices: async () => {
    const res = await apiClient.get('/invoices');
    return res.data?.data || res.data || [];
  },
  getLocations: async () => {
    const res = await apiClient.get('/inventory/locations');
    return res.data?.data || res.data || [];
  },
  getInventory: async () => {
    const res = await apiClient.get('/inventory');
    return res.data?.data || res.data || [];
  },
  getReconciliations: async () => {
    const res = await apiClient.get('/shift-reconciliations');
    return res.data?.data || [];
  },
  createReconciliation: async (payload: {
    reconcile_date: string;
    location_id?: string;
    location_name?: string;
    operator_name: string;
    bills_count: number;
    total_revenue: number;
    cash_amount: number;
    upi_amount: number;
    bank_amount: number;
    credit_amount: number;
    notes?: string;
  }) => {
    const res = await apiClient.post('/shift-reconciliations', payload);
    return res.data;
  },
};

// ----------------------------------------------------
// 5. PUBLIC ENQUIRY / CONTACT US API
// ----------------------------------------------------
export interface EnquiryPayload {
  name: string;
  company_name: string;
  phone: string;
  email?: string | null;
  location: string;
  product_requested: string;
  estimated_quantity: string;
  message?: string | null;
}

export const EnquiryAPI = {
  create: async (payload: EnquiryPayload) => {
    const res = await apiClient.post('/enquiries', payload);
    return res.data;
  },
};

// ----------------------------------------------------
// 6. PROMOTIONS / COUPONS API
// ----------------------------------------------------
export interface Promotion {
  id: string | number;
  title: string;
  promo_code?: string;
  discount_percent?: string;
  description?: string;
}

export const PromotionAPI = {
  getAll: async (): Promise<Promotion[]> => {
    const res = await apiClient.get('/promotions');
    return res.data?.data || res.data || [];
  },
};

// ----------------------------------------------------
// 7. VENDOR PURCHASE & SALES ENTRY API
// ----------------------------------------------------
export const VendorEntryAPI = {
  getInventory: async () => {
    const res = await apiClient.get('/vendor/inventory');
    return res.data?.data || [];
  },
  getPurchases: async () => {
    const res = await apiClient.get('/vendor/purchases');
    return res.data?.data || [];
  },
  createPurchase: async (payload: {
    supplier_bill_no?: string | null;
    payment_method?: string;
    payment_ref?: string | null;
    notes?: string | null;
    items: Array<{ sku: string; qty: number; unit_price: number }>;
  }) => {
    const res = await apiClient.post('/vendor/purchases', payload);
    return res.data;
  },
  getSales: async () => {
    const res = await apiClient.get('/vendor/sales');
    return res.data?.data || [];
  },
  createSale: async (payload: {
    customer_name: string;
    customer_phone: string;
    vehicle_number: string;
    payment_method?: string;
    payment_ref?: string | null;
    notes?: string | null;
    items: Array<{ sku: string; qty: number; unit_price: number }>;
  }) => {
    const res = await apiClient.post('/vendor/sales', payload);
    return res.data;
  },
};

// ----------------------------------------------------
// 8. COMPANY, GST, CIN & INVOICE SETTINGS API
// ----------------------------------------------------
export const SettingsAPI = {
  getCompany: async () => {
    const res = await apiClient.get('/settings/company');
    return res.data?.data || null;
  },
};
