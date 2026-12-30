// ULTRABLUE+ REAL LARAVEL REST API CLIENT
// Direct HTTP communication with Laravel 12 Backend (http://127.0.0.1:8000/api)

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || (typeof window !== 'undefined' && window.location.hostname === 'localhost' ? 'http://127.0.0.1:8000/api' : '/api');

const headers = {
  'Content-Type': 'application/json',
  'Accept': 'application/json'
};

// ----------------------------------------------------
// 1. PRODUCTS API (Full Dynamic Database CRUD)
// ----------------------------------------------------
export const ProductAPI = {
  getAll: async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/products`, { headers });
      const json = await res.json();
      if (!json.data || !Array.isArray(json.data)) return [];
      const list = json.data.map(p => ({
        id: p.id,
        name: p.name,
        category: p.category || p.category_name || 'DEF',
        categoryName: p.category_name || p.category || 'DEF',
        capacity: p.capacity || '',
        shortName: p.short_name || p.name,
        badge: p.badge || '',
        imageUrl: p.image_url || '/images/def_bucket_20l.jpg',
        bestFor: p.best_for || p.description || '',
        description: p.description || p.best_for || '',
        defaultQty: p.default_qty || '1 Unit',
        mrp: parseFloat(p.mrp) || (p.pack_variants?.[0]?.standard_mrp ? parseFloat(p.pack_variants[0].standard_mrp) : 0),
        distributorPrice: parseFloat(p.distributor_price) || (p.pack_variants?.[0]?.distributor_base_price ? parseFloat(p.pack_variants[0].distributor_base_price) : 0),
        priceLabel: p.price_label || '',
        rateBadge: p.rate_badge || '',
        isActive: p.is_active !== undefined ? Boolean(p.is_active) : true,
        sortOrder: p.sort_order || 0,
        offerTag: p.offer_tag || null,
        offerDiscount: p.offer_discount || null,
        hsnCode: p.hsn_code || '31021000',
        gstRate: parseFloat(p.gst_rate) || 18,
        isGstInclusive: p.is_gst_inclusive !== undefined ? Boolean(p.is_gst_inclusive) : true,
        features: Array.isArray(p.features) ? p.features : (p.features_json ? JSON.parse(p.features_json) : []),
        packOptions: (p.pack_variants && p.pack_variants.length > 0) ? p.pack_variants.map(v => ({
          sku: v.sku,
          size: (!v.pack_size || v.pack_size.trim().toLowerCase() === (p.name || '').trim().toLowerCase()) ? (p.capacity || (v.volume_in_litres ? (v.volume_in_litres + 'L') : 'Standard Pack')) : v.pack_size,
          mrp: parseFloat(v.standard_mrp),
          distributorPrice: parseFloat(v.distributor_base_price),
          gstRate: parseFloat(p.gst_rate) || 18,
          isGstInclusive: p.is_gst_inclusive !== undefined ? Boolean(p.is_gst_inclusive) : true,
          isPopular: Boolean(v.is_popular)
        })) : []
      }));
      return list.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
    } catch {
      return [];
    }
  },

  reorder: async (items) => {
    try {
      const res = await fetch(`${API_BASE_URL}/products/reorder`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ items })
      });
      return await res.json();
    } catch (err) {
      console.error('Failed to reorder products:', err);
      return { success: false };
    }
  },

  getById: async (id) => {
    const res = await fetch(`${API_BASE_URL}/products/${id}`, { headers });
    const json = await res.json();
    return json.data;
  },

  getCategories: async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/products/categories`, { headers });
      const json = await res.json();
      return json.data || [];
    } catch {
      return [];
    }
  },

  createCategory: async (categoryData) => {
    const res = await fetch(`${API_BASE_URL}/products/categories`, {
      method: 'POST',
      headers,
      body: JSON.stringify(categoryData)
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Error creating category.');
    }
    return json;
  },

  deleteCategory: async (id) => {
    const res = await fetch(`${API_BASE_URL}/products/categories/${id}`, {
      method: 'DELETE',
      headers
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Error deleting category.');
    }
    return json;
  },

  create: async (productData) => {
    const res = await fetch(`${API_BASE_URL}/products`, {
      method: 'POST',
      headers,
      body: JSON.stringify(productData)
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      const err = new Error(json.message || 'Error creating product.');
      err.errors = json.errors || {};
      throw err;
    }
    return json;
  },

  update: async (id, productData) => {
    const res = await fetch(`${API_BASE_URL}/products/${id}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(productData)
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      const err = new Error(json.message || 'Error updating product.');
      err.errors = json.errors || {};
      throw err;
    }
    return json;
  },

  delete: async (id) => {
    const res = await fetch(`${API_BASE_URL}/products/${id}`, {
      method: 'DELETE',
      headers
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Error deleting product.');
    }
    return json;
  },

  toggleStatus: async (id) => {
    const res = await fetch(`${API_BASE_URL}/products/${id}/toggle-status`, {
      method: 'PATCH',
      headers
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Error updating product status.');
    }
    return json;
  },

  uploadImage: async (file) => {
    const formData = new FormData();
    formData.append('image', file);
    const res = await fetch(`${API_BASE_URL}/upload`, {
      method: 'POST',
      headers: {
        'Accept': 'application/json'
      },
      body: formData
    });
    
    let json;
    try {
      json = await res.json();
    } catch (parseErr) {
      throw new Error(`Server returned HTTP ${res.status} (${res.statusText || 'Upload Error'}).`);
    }

    if (!res.ok || !json.success) {
      const errMsg = json.message || (json.errors ? Object.values(json.errors).flat().join(' ') : 'Image upload failed on server.');
      const err = new Error(errMsg);
      err.errors = json.errors;
      throw err;
    }
    return json;
  }
};

// ----------------------------------------------------
// 1.1 PROMOTIONS & PUSH NOTIFICATIONS API
// ----------------------------------------------------
export const PromotionAPI = {
  getAll: async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/promotions`, { headers });
      const json = await res.json();
      return json.data || [];
    } catch {
      return [];
    }
  },

  create: async (promoData) => {
    const res = await fetch(`${API_BASE_URL}/promotions`, {
      method: 'POST',
      headers,
      body: JSON.stringify(promoData)
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Error broadcasting promotion.');
    }
    return json;
  },

  delete: async (id) => {
    const res = await fetch(`${API_BASE_URL}/promotions/${id}`, {
      method: 'DELETE',
      headers
    });
    return await res.json();
  }
};

// ----------------------------------------------------
// 2. INVENTORY & LOCATIONS API
// ----------------------------------------------------
export const InventoryAPI = {
  getAll: async () => {
    const res = await fetch(`${API_BASE_URL}/inventory`, { headers });
    const json = await res.json();
    return (json.data || []).map(b => ({
      id: b.id,
      locationId: b.location_id,
      locationName: b.location_name,
      productName: b.product_name,
      sku: b.sku,
      packSize: b.pack_size,
      availableStock: b.available_stock,
      reservedStock: b.reserved_stock,
      minThreshold: b.min_threshold,
      batchNo: b.batch_number,
      mfgDate: b.mfg_date,
      expDate: b.expiry_date,
      status: b.available_stock > b.min_threshold ? 'HEALTHY' : b.available_stock > 0 ? 'LOW_STOCK' : 'OUT_OF_STOCK'
    }));
  },

  getLocations: async (includeAll = false) => {
    try {
      const url = includeAll ? `${API_BASE_URL}/inventory/locations?all=1` : `${API_BASE_URL}/inventory/locations`;
      const res = await fetch(url, { headers });
      const json = await res.json();
      return json.data || [];
    } catch {
      return [];
    }
  },

  createLocation: async (locationData) => {
    const res = await fetch(`${API_BASE_URL}/inventory/locations`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        name: locationData.name,
        city: locationData.city,
        state: locationData.state,
        location_type: locationData.type || 'depot',
        address: locationData.address,
        pincode: locationData.pincode,
        contact_phone: locationData.phone
      })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to create depot location');
    return json;
  },

  updateLocation: async (id, locationData) => {
    const res = await fetch(`${API_BASE_URL}/inventory/locations/${id}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        name: locationData.name,
        city: locationData.city,
        state: locationData.state,
        address: locationData.address,
        contact_phone: locationData.phone,
        is_active: locationData.isActive
      })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to update depot location');
    return json;
  },

  toggleLocationStatus: async (id) => {
    const res = await fetch(`${API_BASE_URL}/inventory/locations/${id}/toggle`, {
      method: 'PATCH',
      headers
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to toggle depot status');
    return json;
  },

  deleteLocation: async (id) => {
    const res = await fetch(`${API_BASE_URL}/inventory/locations/${id}`, {
      method: 'DELETE',
      headers
    });
    return await res.json();
  },

  refill: async (params) => {
    const locationId = params.location_id || params.locationId;
    const sku = params.sku;
    const qty = params.quantity || params.qty;
    const batchNo = params.batch_number || params.batch_no || params.batchNo;

    const res = await fetch(`${API_BASE_URL}/inventory/refill`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        location_id: locationId,
        sku: sku,
        quantity: parseInt(qty),
        batch_number: batchNo,
        mfg_date: params.mfg_date || params.mfgDate,
        expiry_date: params.exp_date || params.expiry_date || params.expDate
      })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to process inventory refill');
    return json;
  },

  refillStock: async (params) => {
    return InventoryAPI.refill(params);
  }
};

// ----------------------------------------------------
// 3. SALES POS INVOICES API (Strict Anti-Overbill)
// ----------------------------------------------------
export const SalesAPI = {
  getAllInvoices: async (params = {}) => {
    let url = `${API_BASE_URL}/invoices`;
    const searchParams = new URLSearchParams();
    if (params.distributorPhone) searchParams.append('distributor_phone', params.distributorPhone);
    if (params.distributorCompany) searchParams.append('distributor_company', params.distributorCompany);
    if (params.distributorName) searchParams.append('distributor_name', params.distributorName);
    if (params.customerPhone) searchParams.append('phone', params.customerPhone);
    if (params.customerName) searchParams.append('customer_name', params.customerName);

    const qs = searchParams.toString();
    if (qs) url += `?${qs}`;

    const res = await fetch(url, { headers });
    const json = await res.json();
    return (json.data || []).map(inv => ({
      id: inv.invoice_number || inv.id,
      invoiceNumber: inv.invoice_number || inv.id,
      customerName: inv.customer_name || '',
      customerPhone: inv.customer_phone || '',
      customerVehicleNumber: inv.customer_vehicle_number || inv.customerVehicleNumber || '',
      customerGstin: inv.customer_gstin || '',
      customerAddress: inv.customer_address || '',
      shippingName: inv.shipping_name || '',
      shippingGstin: inv.shipping_gstin || '',
      shippingPhone: inv.shipping_phone || '',
      shippingAddress: inv.shipping_address || '',
      transporterName: inv.transporter_name || '',
      vehicleNumber: inv.vehicle_number || inv.vehicleNo || '',
      vehicleNo: inv.vehicle_number || inv.vehicleNo || '',
      driverNumber: inv.driver_number || '',
      location: inv.location_name || '',
      depotName: inv.location_name || '',
      operatorName: inv.operator_name || '',
      date: inv.created_at ? new Date(inv.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) : '',
      createdAt: inv.created_at ? new Date(inv.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) : '',
      rawCreatedAt: inv.created_at || null,
      subtotal: parseFloat(inv.subtotal || 0),
      discount: parseFloat(inv.discount_amount || 0),
      taxable: parseFloat(inv.taxable_amount || inv.subtotal || 0),
      cgst: parseFloat(inv.cgst_amount || 0),
      sgst: parseFloat(inv.sgst_amount || 0),
      taxAmount: parseFloat(inv.cgst_amount || 0) + parseFloat(inv.sgst_amount || 0),
      grandTotal: parseFloat(inv.grand_total || 0),
      paymentMethod: inv.payment_method || '',
      paymentStatus: inv.payment_status || 'PAID',
      smsSent: Boolean(inv.is_sms_sent),
      quantity: inv.items?.[0]?.quantity || 0,
      quantityLiters: inv.items?.[0]?.quantity || 0,
      productName: inv.items?.[0]?.product_name || '',
      sku: inv.items?.[0]?.sku || '',
      items: Array.isArray(inv.items) && inv.items.length > 0 ? inv.items.map(it => ({
        name: it.product_name ? `${it.product_name}${it.pack_size ? ` (${it.pack_size})` : ''}` : '',
        sku: it.sku || '',
        batchNo: it.batch_number || '',
        batch_number: it.batch_number || '',
        qty: parseInt(it.quantity, 10) || 0,
        unitPrice: parseFloat(it.unit_price || 0),
        amount: parseFloat(it.line_total || 0)
      })) : []
    }));
  },

  createInvoice: async ({
    customerName,
    customerPhone,
    customerVehicleNo = '',
    customerGstin = '',
    customerAddress = '',
    shippingName = '',
    shippingGstin = '',
    shippingPhone = '',
    shippingAddress = '',
    transporterName = '',
    vehicleNo,
    driverNumber = '',
    locationId,
    operatorName,
    items,
    discountAmount = 0,
    discountType = 'none',
    couponCode = null,
    paymentMethod = 'UPI',
    paymentRef = '',
    distributorId = null,
    distributorOrderId = null,
    paymentMode = 'FULL_PAID',
    paidAmount = 0,
    creditAmount = 0
  }) => {
    const res = await fetch(`${API_BASE_URL}/invoices/create`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        customer_name: customerName,
        customer_phone: customerPhone,
        customer_vehicle_number: customerVehicleNo ? String(customerVehicleNo).trim().toUpperCase() : null,
        customer_gstin: customerGstin ? String(customerGstin).trim().toUpperCase() : null,
        customer_address: customerAddress ? String(customerAddress).trim() : null,
        shipping_name: shippingName ? String(shippingName).trim() : null,
        shipping_gstin: shippingGstin ? String(shippingGstin).trim().toUpperCase() : null,
        shipping_phone: shippingPhone ? String(shippingPhone).trim() : null,
        shipping_address: shippingAddress ? String(shippingAddress).trim() : null,
        transporter_name: transporterName ? String(transporterName).trim() : null,
        vehicle_number: vehicleNo ? String(vehicleNo).trim().toUpperCase() : null,
        driver_number: driverNumber ? String(driverNumber).trim() : null,
        location_id: locationId,
        operator_name: operatorName,
        discount_amount: parseFloat(discountAmount) || 0,
        discount_type: discountType,
        coupon_code: couponCode,
        items: items.map(i => ({
          sku: i.sku,
          qty: parseInt(i.qty, 10),
          unit_price: parseFloat(i.unitPrice)
        })),
        payment_method: paymentMethod,
        payment_ref: paymentRef,
        distributor_id: distributorId,
        distributor_order_id: distributorOrderId,
        payment_mode: paymentMode,
        paid_amount: parseFloat(paidAmount) || 0,
        credit_amount: parseFloat(creditAmount) || 0
      })
    });

    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Invoice creation failed on backend.');
    }
    return json;
  },

  getReconciliations: async () => {
    const res = await fetch(`${API_BASE_URL}/shift-reconciliations`, { headers });
    const json = await res.json();
    return json.data || [];
  },

  createReconciliation: async (payload) => {
    const res = await fetch(`${API_BASE_URL}/shift-reconciliations`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload)
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Failed to save shift reconciliation.');
    }
    return json.data;
  }
};

// ----------------------------------------------------
// 3b. B2B DISTRIBUTOR ORDERS API (Order -> Approval -> Billing Lifecycle)
// ----------------------------------------------------
export const DistributorOrderAPI = {
  getAll: async (params = {}) => {
    const cleanParams = Object.fromEntries(Object.entries(params).filter(([_, v]) => v != null && v !== ''));
    const query = new URLSearchParams(cleanParams).toString();
    const url = `${API_BASE_URL}/distributor-orders${query ? `?${query}` : ''}`;
    const res = await fetch(url, { headers });
    const json = await res.json();
    return (json.data || []).map(o => ({
      id: o.id,
      orderNumber: o.order_number,
      distributorId: o.distributor_id,
      distributorName: o.distributor_name,
      distributorCompany: o.distributor_company,
      distributorPhone: o.distributor_phone,
      distributorEmail: o.distributor_email,
      distributorGstin: o.distributor_gstin || o.distributor_profile_gstin || '',
      distributorAddress: o.distributor_address || '',
      deliveryCity: o.delivery_city,
      deliveryState: o.delivery_state,
      totalEstimatedValue: parseFloat(o.total_estimated_value || 0),
      status: o.status,
      orderNotes: o.order_notes,
      adminNotes: o.admin_notes,
      approvedBy: o.approved_by,
      approvedAt: o.approved_at,
      invoiceId: o.invoice_id,
      invoiceNumber: o.invoice_number,
      createdAt: o.created_at,
      date: o.created_at ? new Date(o.created_at).toLocaleDateString('en-IN') : '',
      creditLimit: parseFloat(o.credit_limit || 0),
      outstandingCredit: parseFloat(o.outstanding_credit || 0),
      availableCredit: parseFloat(o.available_credit || 0),
      items: (o.items || []).map(it => ({
        id: it.id,
        variantId: it.variant_id,
        sku: it.sku,
        productName: it.product_name,
        packSize: it.pack_size,
        quantity: parseInt(it.quantity, 10),
        unitPrice: parseFloat(it.unit_price || 0),
        lineTotal: parseFloat(it.line_total || 0)
      }))
    }));
  },

  create: async (orderData) => {
    const res = await fetch(`${API_BASE_URL}/distributor-orders`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        distributor_name: orderData.distributorName,
        distributor_company: orderData.distributorCompany,
        distributor_phone: orderData.distributorPhone,
        distributor_email: orderData.distributorEmail,
        distributor_gstin: orderData.distributorGstin,
        delivery_city: orderData.deliveryCity,
        delivery_state: orderData.deliveryState,
        order_notes: orderData.orderNotes,
        items: (orderData.items || []).map(it => ({
          sku: it.sku,
          quantity: parseInt(it.quantity || it.qty, 10),
          unit_price: parseFloat(it.unitPrice || 0)
        }))
      })
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Failed to place distributor order.');
    }
    return json;
  },

  approve: async (orderId, payload = {}) => {
    const res = await fetch(`${API_BASE_URL}/distributor-orders/${orderId}/approve`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify(payload)
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Failed to approve order.');
    }
    return json;
  },

  reject: async (orderId, reason = '') => {
    const res = await fetch(`${API_BASE_URL}/distributor-orders/${orderId}/reject`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ reason })
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Failed to reject order.');
    }
    return json;
  },

  getCreditLedger: async (distributorId) => {
    const res = await fetch(`${API_BASE_URL}/distributors/${distributorId}/credit-ledger`, { headers });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Failed to fetch credit ledger.');
    }
    return json;
  },

  settleCredit: async ({ distributorId, amount, paymentMethod, referenceNo, notes, recordedBy }) => {
    const res = await fetch(`${API_BASE_URL}/distributors/settle-credit`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        distributor_id: distributorId,
        amount: parseFloat(amount),
        payment_method: paymentMethod,
        reference_no: referenceNo,
        notes: notes || '',
        recorded_by: recordedBy || 'Admin Accounts'
      })
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Failed to record credit settlement.');
    }
    return json;
  }
};

// ----------------------------------------------------
// 4. DISTRIBUTORS API
// ----------------------------------------------------
export const DistributorAPI = {
  getAll: async () => {
    const res = await fetch(`${API_BASE_URL}/distributors`, { headers });
    const json = await res.json();
    return (json.data || []).map(d => {
      const rawLimit = parseFloat(d.credit_limit || 0);
      const rawOutstanding = parseFloat(d.outstanding_credit || 0);
      const rawAvailable = Math.max(0, rawLimit - rawOutstanding);
      return {
        id: d.id,
        name: d.company_name,
        companyName: d.company_name,
        contactPerson: d.contact_person,
        phone: d.phone,
        email: d.email,
        gstin: d.gstin,
        city: d.territory_city || '',
        state: d.territory_state || '',
        address: d.address || '',
        businessType: d.business_type || '',
        registrationDate: d.registration_date || '',
        panNo: d.pan_no || '',
        pincode: d.pincode || '',
        gstStatus: d.gst_status || 'Active',
        tier: d.discount_tier || '',
        creditLimit: `₹ ${rawLimit.toLocaleString('en-IN')}`,
        rawCreditLimit: rawLimit,
        outstandingCredit: `₹ ${rawOutstanding.toLocaleString('en-IN')}`,
        rawOutstandingCredit: rawOutstanding,
        availableCredit: `₹ ${rawAvailable.toLocaleString('en-IN')}`,
        rawAvailableCredit: rawAvailable,
        accountStatus: d.account_status,
        status: d.account_status,
        totalOrders: 0,
        totalPurchases: '₹ 0',
        joinedDate: new Date(d.created_at).toISOString().split('T')[0]
      };
    });
  },

  create: async (distData) => {
    const res = await fetch(`${API_BASE_URL}/distributors`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        company_name: distData.companyName || distData.company_name,
        contact_person: distData.contactPerson || distData.contact_person,
        phone: distData.phone,
        email: distData.email,
        gstin: distData.gstin,
        territory_city: distData.city || distData.territory_city,
        territory_state: distData.state || distData.territory_state,
        credit_limit: parseFloat(distData.creditLimit ?? distData.credit_limit),
        password: distData.password || undefined
      })
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      const errMsg = json.message || (json.errors ? Object.values(json.errors).flat().join(' ') : 'Error creating distributor account.');
      throw new Error(errMsg);
    }
    return json;
  },

  update: async (id, distData) => {
    const res = await fetch(`${API_BASE_URL}/distributors/${id}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        company_name: distData.companyName || distData.company_name,
        contact_person: distData.contactPerson || distData.contact_person,
        phone: distData.phone,
        email: distData.email,
        gstin: distData.gstin,
        territory_city: distData.city || distData.territory_city,
        territory_state: distData.state || distData.territory_state,
        account_status: distData.accountStatus || distData.status,
        credit_limit: parseFloat(distData.creditLimit ?? distData.rawCreditLimit)
      })
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      const errMsg = json.message || (json.errors ? Object.values(json.errors).flat().join(' ') : 'Error updating distributor account.');
      throw new Error(errMsg);
    }
    return json;
  },

  createDirect: async (distData) => {
    return await DistributorAPI.create(distData);
  },

  register: async (distData) => {
    const res = await fetch(`${API_BASE_URL}/distributors/register`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        company_name: distData.companyName || distData.company_name,
        contact_person: distData.contactPerson || distData.contact_person,
        phone: distData.phone,
        email: distData.email,
        gstin: distData.gstin,
        territory_city: distData.city || distData.territory_city,
        territory_state: distData.state || distData.territory_state
      })
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Registration failed.');
    }
    return json;
  },

  updateStatus: async (id, status, creditLimit) => {
    const payload = { account_status: status };
    if (creditLimit !== undefined && creditLimit !== null && !isNaN(creditLimit)) {
      payload.credit_limit = parseFloat(creditLimit);
    }
    const res = await fetch(`${API_BASE_URL}/distributors/${id}/status`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify(payload)
    });
    return await res.json();
  }
};

// ----------------------------------------------------
// 5. SALES OPERATORS API (Create & Manage Operators)
// ----------------------------------------------------
export const OperatorAPI = {
  getAll: async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/operators`, { headers });
      const json = await res.json();
      return json.data || [];
    } catch {
      return [];
    }
  },

  create: async (opData) => {
    const res = await fetch(`${API_BASE_URL}/operators`, {
      method: 'POST',
      headers,
      body: JSON.stringify(opData)
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Failed to create operator account.');
    }
    return json;
  },

  update: async (id, opData) => {
    const res = await fetch(`${API_BASE_URL}/operators/${id}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(opData)
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Failed to update operator account.');
    }
    return json;
  },

  updateStatus: async (id, status) => {
    const res = await fetch(`${API_BASE_URL}/operators/${id}/status`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ status })
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Failed to update operator status.');
    }
    return json;
  },

  updateLocation: async (id, assignedDepot) => {
    const res = await fetch(`${API_BASE_URL}/operators/${id}/location`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ assignedDepot, assigned_depot: assignedDepot })
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Failed to update operator location.');
    }
    return json;
  },

  reassignDepot: async (id, assignedDepot) => {
    return await OperatorAPI.updateLocation(id, assignedDepot);
  },

  resetPin: async (id, newPin) => {
    const res = await fetch(`${API_BASE_URL}/operators/${id}/reset-pin`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ newPin })
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Failed to reset operator PIN.');
    }
    return json;
  }
};

// ----------------------------------------------------
// 6. AGGREGATED REPORTS & ANALYTICS API
// ----------------------------------------------------
export const ReportAPI = {
  getSummary: async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/reports/summary`, { headers });
      const json = await res.json();
      return json.data || null;
    } catch {
      return null;
    }
  }
};

// ----------------------------------------------------
// 7. COMPANY, GST, CIN & INVOICE SETTINGS API
// ----------------------------------------------------
export const SettingsAPI = {
  getCompany: async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/settings/company`, { headers });
      const json = await res.json();
      return json.data || null;
    } catch {
      return null;
    }
  },

  updateCompany: async (payload) => {
    const res = await fetch(`${API_BASE_URL}/settings/company`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(payload)
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Failed to update company settings.');
    }
    return json;
  }
};

// ----------------------------------------------------
// 7. ENQUIRIES API
// ----------------------------------------------------
export const InquiryAPI = {
  getAll: async () => {
    const res = await fetch(`${API_BASE_URL}/enquiries`, { headers });
    const json = await res.json();
    return (json.data || []).map(q => {
      const code = q.inquiry_code || (q.id ? `INQ-${String(q.id).slice(0, 6)}` : '');
      const dateStr = q.created_at
        ? new Date(q.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })
        : '';
      return {
        id: q.id,
        rawId: q.id,
        inquiryCode: code,
        inquiryNumber: code,
        customerName: q.name || '',
        name: q.name || '',
        companyName: q.company_name || '',
        company: q.company_name || '',
        phone: q.phone || '',
        email: q.email || '',
        city: q.location || '',
        location: q.location || '',
        productInterest: q.product_requested || '',
        packagingNeeded: q.product_requested || '',
        estimatedVolume: q.estimated_quantity || '',
        estimatedQuantity: q.estimated_quantity || '',
        message: q.message || '',
        status: q.status || 'NEW_INQUIRY',
        quotedPrice: q.quoted_price !== undefined && q.quoted_price !== null ? parseFloat(q.quoted_price) : null,
        quotedProduct: q.quoted_product || '',
        validUntil: q.valid_until || '',
        quoteChannels: q.quote_channels || '',
        quoteRecipient: q.quote_recipient || '',
        rejectionReason: q.rejection_reason || '',
        reviewedBy: q.reviewed_by || '',
        reviewedAt: q.reviewed_at || '',
        createdAt: dateStr,
        date: dateStr
      };
    });
  },

  updateStatus: async (id, status) => {
    const res = await fetch(`${API_BASE_URL}/enquiries/${id}/status`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ status })
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Error updating enquiry status.');
    }
    return json;
  },

  submitQuote: async (id, quoteData) => {
    const res = await fetch(`${API_BASE_URL}/enquiries/${id}/quote`, {
      method: 'POST',
      headers,
      body: JSON.stringify(quoteData)
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Error submitting inquiry quotation.');
    }
    return json;
  },

  reject: async (id, rejectData = {}) => {
    const res = await fetch(`${API_BASE_URL}/enquiries/${id}/reject`, {
      method: 'POST',
      headers,
      body: JSON.stringify(rejectData)
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Error rejecting enquiry.');
    }
    return json;
  },

  create: async (inqData) => {
    const res = await fetch(`${API_BASE_URL}/enquiries`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        name: inqData.name,
        company_name: inqData.company || inqData.company_name,
        phone: inqData.phone,
        email: inqData.email || null,
        location: inqData.location || inqData.city,
        product_requested: inqData.packagingNeeded || inqData.productInterest || inqData.product || '',
        estimated_quantity: inqData.quantity || inqData.estimatedVolume || inqData.estimatedQuantity || '',
        message: inqData.message || null
      })
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      const err = new Error(json.message || 'Enquiry submission failed.');
      err.errors = json.errors || {};
      throw err;
    }
    return json;
  }
};

// ----------------------------------------------------
// 8. CSV EXPORT UTILITY
// ----------------------------------------------------
export function exportToCSV(filename, rows) {
  if (!rows || !rows.length) return;
  const separator = ',';
  const keys = Object.keys(rows[0]);
  const csvContent =
    keys.join(separator) +
    '\n' +
    rows.map(row => {
      return keys.map(k => {
        let cell = row[k] === null || row[k] === undefined ? '' : row[k];
        cell = typeof cell === 'object' ? JSON.stringify(cell) : String(cell);
        cell = cell.replace(/"/g, '""');
        if (cell.search(/("|,|\n)/g) >= 0) cell = `"${cell}"`;
        return cell;
      }).join(separator);
    }).join('\n');

  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.setAttribute('download', `${filename}_${new Date().toISOString().split('T')[0]}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// ----------------------------------------------------
// 9. JWT AUTHENTICATION API
// ----------------------------------------------------
export const AuthAPI = {
  login: async ({ email, password, role }) => {
    const res = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ email, password, role })
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json.message || 'Authentication failed');
    }
    return json;
  },

  register: async (regData) => {
    const res = await fetch(`${API_BASE_URL}/auth/register`, {
      method: 'POST',
      headers,
      body: JSON.stringify(regData)
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json.message || 'Registration failed');
    }
    return json;
  },

  verifyToken: async (token) => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/me`, {
        headers: {
          ...headers,
          'Authorization': `Bearer ${token}`
        }
      });
      const json = await res.json();
      return json.status === 'success' ? json.user : null;
    } catch {
      return null;
    }
  }
};

// ----------------------------------------------------
// 10. COMPLIANCE & MASTER REGISTRIES API
// ----------------------------------------------------
export const ComplianceAPI = {
  // Parameters
  getParameters: async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/compliance/parameters`, { headers });
      const json = await res.json();
      return json.data || [];
    } catch {
      return [];
    }
  },

  createParameter: async (paramData) => {
    const res = await fetch(`${API_BASE_URL}/compliance/parameters`, {
      method: 'POST',
      headers,
      body: JSON.stringify(paramData)
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to create parameter');
    return json;
  },

  deleteParameter: async (id) => {
    const res = await fetch(`${API_BASE_URL}/compliance/parameters/${id}`, {
      method: 'DELETE',
      headers
    });
    return await res.json();
  },

  // OEM Approvals
  getOemApprovals: async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/compliance/oem-approvals`, { headers });
      const json = await res.json();
      return json.data || [];
    } catch {
      return [];
    }
  },

  createOemApproval: async (oemData) => {
    const res = await fetch(`${API_BASE_URL}/compliance/oem-approvals`, {
      method: 'POST',
      headers,
      body: JSON.stringify(oemData)
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to create OEM approval');
    return json;
  },

  deleteOemApproval: async (id) => {
    const res = await fetch(`${API_BASE_URL}/compliance/oem-approvals/${id}`, {
      method: 'DELETE',
      headers
    });
    return await res.json();
  },

  // Master Pack Sizes
  getPackSizes: async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/compliance/pack-sizes`, { headers });
      const json = await res.json();
      return json.data || [];
    } catch {
      return [];
    }
  },

  createPackSize: async (packData) => {
    const res = await fetch(`${API_BASE_URL}/compliance/pack-sizes`, {
      method: 'POST',
      headers,
      body: JSON.stringify(packData)
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to create pack configuration');
    return json;
  },

  deletePackSize: async (id) => {
    const res = await fetch(`${API_BASE_URL}/compliance/pack-sizes/${id}`, {
      method: 'DELETE',
      headers
    });
    return await res.json();
  },

  // Batch Certificates
  getBatchCertificates: async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/compliance/batch-certificates`, { headers });
      const json = await res.json();
      return json.data || [];
    } catch {
      return [];
    }
  },

  createBatchCertificate: async (certData) => {
    const res = await fetch(`${API_BASE_URL}/compliance/batch-certificates`, {
      method: 'POST',
      headers,
      body: JSON.stringify(certData)
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to issue batch certificate');
    return json;
  },

  deleteBatchCertificate: async (id) => {
    const res = await fetch(`${API_BASE_URL}/compliance/batch-certificates/${id}`, {
      method: 'DELETE',
      headers
    });
    return await res.json();
  }
};

export const TerritoryAPI = {
  getAll: async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/territories`, { headers });
      const json = await res.json();
      return json.grouped || {};
    } catch {
      return {};
    }
  },

  getAllList: async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/territories`, { headers });
      const json = await res.json();
      return json.data || [];
    } catch {
      return [];
    }
  },

  create: async (stateOrData, cityArg) => {
    const payload = typeof stateOrData === 'object'
      ? { state: stateOrData.state, city: stateOrData.city, region_code: stateOrData.regionCode || stateOrData.region_code }
      : { state: stateOrData, city: cityArg };
    const res = await fetch(`${API_BASE_URL}/territories`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload)
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to save territory');
    return json;
  },

  update: async (id, data) => {
    const res = await fetch(`${API_BASE_URL}/territories/${id}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(data)
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to update territory');
    return json;
  },

  delete: async (id) => {
    const res = await fetch(`${API_BASE_URL}/territories/${id}`, {
      method: 'DELETE',
      headers
    });
    return await res.json();
  }
};



// ----------------------------------------------------
// GSTIN REAL-TIME VERIFICATION API (DB-First + External API Fallback)
// ----------------------------------------------------
export const GstAPI = {
  verify: async (gstin) => {
    const clean = String(gstin || '').trim().toUpperCase();
    if (!clean) {
      throw new Error('Please enter a GSTIN number.');
    }
    const res = await fetch(`${API_BASE_URL}/gst/verify/${encodeURIComponent(clean)}`, {
      method: 'GET',
      headers
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Failed to verify GSTIN.');
    }
    return json;
  }
};

// ----------------------------------------------------
// 11. VENDOR MANAGEMENT & ENTRY API
// ----------------------------------------------------
const getAuthHeaders = () => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('ub_jwt_token') : null;
  return token ? { ...headers, Authorization: `Bearer ${token}` } : headers;
};

export const VendorAPI = {
  getAll: async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/vendors`, { headers: getAuthHeaders() });
      const json = await res.json();
      return json.data || [];
    } catch {
      return [];
    }
  },

  create: async (vendorData) => {
    const res = await fetch(`${API_BASE_URL}/vendors`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(vendorData)
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Failed to create vendor account.');
    }
    return json;
  },

  updateStatus: async (id, status) => {
    const res = await fetch(`${API_BASE_URL}/vendors/${id}/status`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ status })
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Failed to update vendor status.');
    }
    return json;
  },

  resetPin: async (id, newPin) => {
    const res = await fetch(`${API_BASE_URL}/vendors/${id}/reset-pin`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ newPin })
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Failed to reset vendor PIN.');
    }
    return json;
  }
};

export const VendorEntryAPI = {
  getInventory: async (vendorUserId = null) => {
    const qs = vendorUserId ? `?vendor_user_id=${encodeURIComponent(vendorUserId)}` : '';
    const res = await fetch(`${API_BASE_URL}/vendor/inventory${qs}`, { headers: getAuthHeaders() });
    const json = await res.json();
    if (!res.ok || !json.success) return [];
    return json.data || [];
  },

  getPurchases: async (vendorUserId = null) => {
    const qs = vendorUserId ? `?vendor_user_id=${encodeURIComponent(vendorUserId)}` : '';
    const res = await fetch(`${API_BASE_URL}/vendor/purchases${qs}`, { headers: getAuthHeaders() });
    const json = await res.json();
    if (!res.ok || !json.success) return [];
    return json.data || [];
  },

  createPurchase: async (payload) => {
    const res = await fetch(`${API_BASE_URL}/vendor/purchases`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload)
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Failed to record purchase entry.');
    }
    return json;
  },

  getSales: async (vendorUserId = null) => {
    const qs = vendorUserId ? `?vendor_user_id=${encodeURIComponent(vendorUserId)}` : '';
    const res = await fetch(`${API_BASE_URL}/vendor/sales${qs}`, { headers: getAuthHeaders() });
    const json = await res.json();
    if (!res.ok || !json.success) return [];
    return json.data || [];
  },

  createSale: async (payload) => {
    const res = await fetch(`${API_BASE_URL}/vendor/sales`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload)
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Failed to record sales entry.');
    }
    return json;
  }
};
