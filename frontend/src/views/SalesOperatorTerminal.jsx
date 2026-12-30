import React, { useState, useEffect, useMemo } from 'react';
import {
  ShoppingCart,
  Search,
  Plus,
  Trash2,
  Printer,
  Download,
  Send,
  CheckCircle2,
  AlertTriangle,
  FileText,
  User,
  Truck,
  Warehouse,
  Sparkles,
  CreditCard,
  Phone,
  RefreshCw,
  TrendingUp,
  BarChart3,
  Package,
  ShieldCheck,
  DollarSign,
  Tag,
  Percent,
  X,
  Minus
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/Input';
import { StatusBadge } from '../components/ui/StatusBadge';
import { DataTable } from '../components/ui/DataTable';
import { KPICard } from '../components/ui/KPICard';
import { InvoiceModal, WhatsAppIcon } from '../components/ui/InvoiceModal';
import { Modal } from '../components/ui/Modal';
import {
  InventoryAPI,
  SalesAPI,
  ProductAPI,
  PromotionAPI,
  DistributorOrderAPI,
  DistributorAPI,
  GstAPI
} from '../services/api';
import { ROLES } from '../config/roles';
import { toast } from '../context/ToastContext';

export const SalesOperatorTerminal = ({ authUser, activeTab: externalTab, onTabChange }) => {
  const [currentTab, setCurrentTab] = useState(() => {
    if (externalTab === 'stock_check') return 'stock_check';
    if (externalTab === 'sales_history') return 'sales_history';
    if (externalTab === 'shift_summary') return 'shift_summary';
    return 'pos_billing';
  });

  const [selectedLocation, setSelectedLocation] = useState('');
  const [locations, setLocations] = useState([]);
  const [products, setProducts] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [activeInvoiceForModal, setActiveInvoiceForModal] = useState(null);
  const [loading, setLoading] = useState(false);
  const [stockSearchQuery, setStockSearchQuery] = useState('');

  const currentOperatorName = authUser?.name || '';

  // Helper to extract assigned depot for sales operator
  const getOperatorAssignedDepot = () => {
    return authUser?.assignedDepot || authUser?.assigned_depot || authUser?.stationDepot || authUser?.organization || '';
  };

  const assignedDepotName = getOperatorAssignedDepot();
  const isOperator = authUser?.role === ROLES.OPERATOR;

  const filterLocationsForUser = (allLocs) => {
    if (!isOperator || !assignedDepotName) {
      return allLocs;
    }
    return allLocs.filter(l =>
      l.name.toLowerCase().trim() === assignedDepotName.toLowerCase().trim() ||
      l.name.toLowerCase().includes(assignedDepotName.toLowerCase()) ||
      assignedDepotName.toLowerCase().includes(l.name.toLowerCase())
    );
  };

  // Sync external tab prop from sidebar
  useEffect(() => {
    if (externalTab) {
      if (externalTab === 'stock_check') setCurrentTab('stock_check');
      else if (externalTab === 'sales_history') setCurrentTab('sales_history');
      else if (externalTab === 'shift_summary') setCurrentTab('shift_summary');
      else setCurrentTab('pos_billing');
    }
  }, [externalTab]);

  const handleTabSwitch = (tabId) => {
    setCurrentTab(tabId);
    if (onTabChange) onTabChange(tabId);
  };

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerVehicleNo, setCustomerVehicleNo] = useState('');
  const [customerGstin, setCustomerGstin] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [transporterName, setTransporterName] = useState('');
  const [vehicleNo, setVehicleNo] = useState('');
  const [driverNumber, setDriverNumber] = useState('');
  const [shippingName, setShippingName] = useState('');
  const [shippingGstin, setShippingGstin] = useState('');
  const [shippingPhone, setShippingPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [sameAsBillingDetails, setSameAsBillingDetails] = useState(false);
  const [isGstSearching, setIsGstSearching] = useState(false);
  const [gstSearchResult, setGstSearchResult] = useState(null);
  const [gstSearchError, setGstSearchError] = useState('');
  const [isShippingGstSearching, setIsShippingGstSearching] = useState(false);
  const [shippingGstSearchResult, setShippingGstSearchResult] = useState(null);
  const [shippingGstSearchError, setShippingGstSearchError] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [partPaymentMethod, setPartPaymentMethod] = useState('UPI');
  const [paymentRef, setPaymentRef] = useState('');

  // Shift Summary Filter State ('today' | 'weekly' | 'monthly' | 'custom') in IST (Asia/Kolkata)
  const toIstDateKey = (val) => {
    const d = val ? new Date(val) : new Date();
    if (isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(d);
  };
  const todayIso = toIstDateKey(new Date());
  const [shiftFilter, setShiftFilter] = useState('today');
  const [shiftCustomFrom, setShiftCustomFrom] = useState(todayIso);
  const [shiftCustomTo, setShiftCustomTo] = useState(todayIso);
  const [isReconcileModalOpen, setIsReconcileModalOpen] = useState(false);
  const [reconciliations, setReconciliations] = useState([]);
  const [recPage, setRecPage] = useState(1);
  const [isSavingReconcile, setIsSavingReconcile] = useState(false);

  // Approved B2B Distributor Orders State
  const [approvedOrders, setApprovedOrders] = useState([]);
  const [selectedDistributorOrder, setSelectedDistributorOrder] = useState(null);
  const [isB2BModalOpen, setIsB2BModalOpen] = useState(false);
  const [b2bPaymentMode, setB2bPaymentMode] = useState('FULL_CREDIT'); // 'FULL_PAID' | 'FULL_CREDIT' | 'PART_CREDIT'
  const [partPaymentAmount, setPartPaymentAmount] = useState('');

  // Cart State
  const [cartItems, setCartItems] = useState([]);
  const [posError, setPosError] = useState('');
  const [posSuccess, setPosSuccess] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  // Product Search State for POS Billing Terminal
  const [billingProductSearch, setBillingProductSearch] = useState('');

  // Discount & Coupon State
  const [availableCoupons, setAvailableCoupons] = useState([]);
  const [discountType, setDiscountType] = useState('none'); // 'none' | 'percent' | 'amount' | 'coupon'
  const [discountValue, setDiscountValue] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponCodeInput, setCouponCodeInput] = useState('');
  const [couponError, setCouponError] = useState('');

  const handleApplyCouponByCode = (codeToApply) => {
    const code = (codeToApply || couponCodeInput).trim().toUpperCase();
    if (!code) {
      toast.warning('Please enter a coupon code.');
      setCouponError('Please enter a coupon code.');
      return;
    }
    const found = availableCoupons.find(p => (p.promo_code || '').trim().toUpperCase() === code);
    if (!found) {
      toast.error(`Coupon code "${code}" is not valid or expired.`);
      setCouponError(`Coupon code "${code}" is not valid or expired.`);
      return;
    }
    setAppliedCoupon(found);
    setDiscountType('coupon');
    setCouponCodeInput('');
    setCouponError('');
    toast.success(`Coupon code "${code}" applied successfully!`);
  };

  const handleRemoveDiscount = () => {
    setDiscountType('none');
    setDiscountValue('');
    setAppliedCoupon(null);
    setCouponCodeInput('');
    setCouponError('');
  };

  // Strict Validation Rules
  const validateCustomerName = (val) => {
    if (!val || !val.trim()) return 'Customer / Fleet Name is required.';
    if (val.trim().length < 3) return 'Customer Name must be at least 3 characters.';
    if (val.trim().length > 120) return 'Customer Name must be 120 characters or fewer.';
    return '';
  };

  const validateOptionalPhone = (val, label = 'mobile number') => {
    if (!val || !val.trim()) return ''; // Optional
    const cleanDigits = val.replace(/\D/g, '');
    if (cleanDigits.length === 10 && /^[6-9]\d{9}$/.test(cleanDigits)) {
      return '';
    }
    if (cleanDigits.length === 12 && cleanDigits.startsWith('91') && /^[6-9]/.test(cleanDigits.slice(2))) {
      return '';
    }
    return `Enter a valid 10-digit Indian ${label} starting with 6-9 (e.g. 9853675971).`;
  };

  const normalizeOptionalPhone = (val) => {
    if (!val || !val.trim()) return '';
    let clean = val.replace(/\D/g, '');
    if (clean.length === 12 && clean.startsWith('91')) {
      clean = clean.slice(2);
    }
    return clean.length === 10 ? `+91${clean}` : val.trim();
  };

  const validateCustomerPhone = (val) => validateOptionalPhone(val, 'mobile number');

  const validateCustomerGstin = (val) => {
    const clean = String(val || '').trim().toUpperCase();
    if (!clean) return ''; // Optional
    if (clean.length !== 15) return 'GSTIN must be 15 characters (e.g. 21AABCU9603R1ZM).';
    if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(clean)) {
      return 'Invalid GSTIN format (e.g. 21AABCU9603R1ZM).';
    }
    return '';
  };

  useEffect(() => {
    if (!sameAsBillingDetails) return;
    setShippingGstin(customerGstin);
    setShippingName(customerName);
    setShippingPhone(customerPhone);
    setShippingAddress(customerAddress);
    setShippingGstSearchError('');
    setShippingGstSearchResult(null);
    setFieldErrors(prev => ({ ...prev, shippingGstin: '', shippingPhone: '' }));
  }, [sameAsBillingDetails, customerGstin, customerName, customerPhone, customerAddress]);

  const handleGstLookup = async (gstinToQuery, target = 'billing') => {
    const isShipping = target === 'shipping';
    const rawGstin = String(gstinToQuery ?? (isShipping ? shippingGstin : customerGstin) ?? '').trim().toUpperCase();
    const gstErr = validateCustomerGstin(rawGstin);
    const setSearching = isShipping ? setIsShippingGstSearching : setIsGstSearching;
    const setResult = isShipping ? setShippingGstSearchResult : setGstSearchResult;
    const setError = isShipping ? setShippingGstSearchError : setGstSearchError;

    if (!rawGstin) {
      setError('Please enter a 15-character GSTIN to fetch details.');
      setResult(null);
      return;
    }
    if (gstErr) {
      setError(gstErr);
      setResult(null);
      return;
    }

    setError('');
    setSearching(true);
    try {
      const res = await GstAPI.verify(rawGstin);
      if (res && res.success) {
        setResult(res);
        setError('');

        const autoName =
          res.data?.trade_name ||
          res.data?.legal_name ||
          res.data?.company_name ||
          res.distributor?.company_name ||
          '';
        const autoPhoneRaw =
          res.distributor?.phone ||
          res.data?.phone ||
          res.data?.mobile ||
          '';
        const autoAddress =
          res.data?.address ||
          res.distributor?.address ||
          '';
        const cleanPhone10 = (() => {
          if (!autoPhoneRaw) return '';
          const digits = String(autoPhoneRaw).replace(/\D/g, '');
          return digits.length >= 10 ? digits.slice(-10) : digits;
        })();

        if (isShipping) {
          setSameAsBillingDetails(false);
          if (autoName) setShippingName(autoName);
          if (cleanPhone10) setShippingPhone(cleanPhone10);
          if (autoAddress) setShippingAddress(autoAddress);
          setFieldErrors(prev => ({
            ...prev,
            shippingGstin: '',
            shippingPhone: cleanPhone10 ? '' : prev.shippingPhone
          }));
        } else {
          if (autoName) setCustomerName(autoName);
          if (cleanPhone10) setCustomerPhone(cleanPhone10);
          if (autoAddress) setCustomerAddress(autoAddress);
          setFieldErrors(prev => ({
            ...prev,
            customerGstin: '',
            customerName: autoName ? '' : prev.customerName,
            customerPhone: cleanPhone10 ? '' : prev.customerPhone
          }));
        }

        if (res.source === 'database') {
          toast.success(`Found in UltraBlue+ database: ${autoName || rawGstin}`);
        } else {
          toast.success(`Verified via GSTIN API: ${autoName || rawGstin}`);
        }
      }
    } catch (err) {
      setResult(null);
      const errMsg = err.message || 'GSTIN verification failed.';
      setError(errMsg);
      toast.error(errMsg);
    } finally {
      setSearching(false);
    }
  };

  const handleGstinChange = (e, target = 'billing') => {
    const val = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 15);
    if (target === 'shipping') {
      setSameAsBillingDetails(false);
      setShippingGstin(val);
      setShippingGstSearchError('');
      setFieldErrors(prev => ({ ...prev, shippingGstin: val ? validateCustomerGstin(val) : '' }));
      if (val.length === 15 && !validateCustomerGstin(val)) {
        handleGstLookup(val, 'shipping');
      } else if (val.length < 15) {
        setShippingGstSearchResult(null);
      }
      return;
    }
    setCustomerGstin(val);
    setGstSearchError('');
    setFieldErrors(prev => ({ ...prev, customerGstin: val ? validateCustomerGstin(val) : '' }));
    if (val.length === 15 && !validateCustomerGstin(val)) {
      handleGstLookup(val, 'billing');
    } else if (val.length < 15) {
      setGstSearchResult(null);
    }
  };

  const validateVehicleNo = (val) => {
    if (!val || !val.trim()) return ''; // Optional
    const clean = val.trim().toUpperCase().replace(/[\s\-]/g, '');
    // Standard Indian vehicle plate: 2 letters (state) + 1-2 digits (RTO) + optional 0-3 letters (series) + 4 digits
    const standardPlate = /^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{4}$/;
    // Bharat Series (BH): e.g. 22BH1234AA
    const bharatPlate = /^[0-9]{2}BH[0-9]{4}[A-Z]{1,2}$/;
    // Counter sale alias
    const counterKeyword = /^(COUNTER|WALKIN|DIRECT)$/i;

    if (!standardPlate.test(clean) && !bharatPlate.test(clean) && !counterKeyword.test(clean)) {
      return 'Invalid vehicle registration format (e.g. OD05AX4892, 22BH1234AA, or leave blank).';
    }
    return '';
  };

  const validatePaymentRef = (method, ref) => {
    if (method === 'Cash') return '';
    const trimmed = (ref || '').trim();
    if (!trimmed) {
      return method.includes('UPI')
        ? 'UPI UTR / Reference number is required.'
        : 'Bank UTR / Transaction Reference number is required.';
    }
    if (trimmed.length < 4) {
      return 'Reference / UTR must be at least 4 characters.';
    }
    return '';
  };

  const handleNameChange = (e) => {
    const val = e.target.value;
    setCustomerName(val);
    setFieldErrors(prev => ({ ...prev, customerName: validateCustomerName(val) }));
  };

  const handlePhoneChange = (e) => {
    // Strictly sanitize: permit only digits and leading +
    const raw = e.target.value;
    const sanitized = raw.replace(/[^\d\+\s\-]/g, '');
    setCustomerPhone(sanitized);
    setFieldErrors(prev => ({ ...prev, customerPhone: validateCustomerPhone(sanitized) }));
  };

  const handleVehicleChange = (e) => {
    // Strictly sanitize: auto uppercase and remove invalid punctuation
    const raw = e.target.value.toUpperCase();
    const sanitized = raw.replace(/[^A-Z0-9\s\-]/g, '');
    setVehicleNo(sanitized);
    if (sanitized.trim()) {
      setFieldErrors(prev => ({ ...prev, vehicleNo: validateVehicleNo(sanitized) }));
    } else {
      setFieldErrors(prev => ({ ...prev, vehicleNo: '' }));
    }
  };

  const loadData = async () => {
    if (!authUser) return;
    try {
      setLoading(true);
      if (currentTab === 'pos_billing') {
        const [inv, prods, locs, promos, invs, appOrders] = await Promise.all([
          InventoryAPI.getAll().catch(() => []),
          ProductAPI.getAll().catch(() => []),
          InventoryAPI.getLocations().catch(() => []),
          PromotionAPI.getAll().catch(() => []),
          SalesAPI.getAllInvoices().catch(() => []),
          DistributorOrderAPI.getAll({ status: 'APPROVED' }).catch(() => [])
        ]);
        setInventory(inv || []);
        setProducts(prods || []);
        setAvailableCoupons(promos || []);
        setInvoices(invs || []);
        setApprovedOrders(appOrders || []);
        if (locs && locs.length > 0) {
          const userLocs = filterLocationsForUser(locs);
          setLocations(userLocs);
          if (userLocs.length > 0) {
            if (!selectedLocation || !userLocs.some(l => l.id === selectedLocation)) {
              setSelectedLocation(userLocs[0].id);
            }
          }
        }
      } else if (currentTab === 'stock_check') {
        const [inv, locs] = await Promise.all([
          InventoryAPI.getAll().catch(() => []),
          InventoryAPI.getLocations().catch(() => [])
        ]);
        setInventory(inv || []);
        if (locs && locs.length > 0) {
          const userLocs = filterLocationsForUser(locs);
          setLocations(userLocs);
          if (userLocs.length > 0) {
            if (!selectedLocation || !userLocs.some(l => l.id === selectedLocation)) {
              setSelectedLocation(userLocs[0].id);
            }
          }
        }
      } else if (currentTab === 'sales_history' || currentTab === 'shift_summary') {
        const [invs, recs] = await Promise.all([
          SalesAPI.getAllInvoices().catch(() => []),
          currentTab === 'shift_summary' ? SalesAPI.getReconciliations().catch(() => []) : Promise.resolve(null)
        ]);
        setInvoices(invs || []);
        if (recs) setReconciliations(recs);
      }
    } catch (e) {
      console.error('Error fetching terminal data:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authUser) {
      loadData();
    }
  }, [currentTab, authUser]);

  const locationInventory = inventory.filter(i => {
    if (selectedLocation) {
      return i.locationId === selectedLocation;
    }
    if (assignedDepotName) {
      return (
        i.locationName?.toLowerCase().trim() === assignedDepotName.toLowerCase().trim() ||
        (i.locationName && i.locationName.toLowerCase().includes(assignedDepotName.toLowerCase())) ||
        (i.locationName && assignedDepotName.toLowerCase().includes(i.locationName.toLowerCase()))
      );
    }
    return true;
  });

  const getStockForSku = (sku) => {
    const item = locationInventory.find(i => i.sku === sku);
    return item ? item.availableStock : 0;
  };

  const handleAddToCart = (product, pack) => {
    setPosError('');
    const availableStock = getStockForSku(pack.sku);

    if (availableStock <= 0) {
      toast.error(`Cannot add ${pack.size}: Item is OUT OF STOCK at this location.`);
      setPosError(`Cannot add ${pack.size}: Item is OUT OF STOCK at this location.`);
      return;
    }

    const existingIndex = cartItems.findIndex(i => i.sku === pack.sku);
    if (existingIndex >= 0) {
      const currentQty = cartItems[existingIndex].qty;
      if (currentQty + 1 > availableStock) {
        toast.warning(`Cannot increase quantity: Only ${availableStock} units available in stock!`);
        setPosError(`Cannot increase quantity: Only ${availableStock} units available in stock!`);
        return;
      }
      const updated = [...cartItems];
      updated[existingIndex].qty += 1;
      setCartItems(updated);
      toast.info(`Updated "${product.name} (${pack.size})" quantity to ${updated[existingIndex].qty}`);
    } else {
      const batchItem = locationInventory.find(i => i.sku === pack.sku);
      const currentBatchNo = batchItem?.batchNo || '';

      setCartItems([
        ...cartItems,
        {
          productId: product.id,
          sku: pack.sku,
          name: `${product.name} (${pack.size})`,
          packSize: pack.size,
          unitPrice: pack.mrp,
          gstRate: pack.gstRate || product.gstRate || 18,
          isGstInclusive: pack.isGstInclusive !== undefined ? pack.isGstInclusive : (product.isGstInclusive !== undefined ? product.isGstInclusive : true),
          qty: 1,
          batchNo: currentBatchNo
        }
      ]);
      toast.success(`Added "${product.name} (${pack.size})" to billing cart`);
    }
  };

  // Flattened active product variants for instant billing search & quick-add
  const allProductVariants = useMemo(() => {
    return (products || []).filter(p => p.isActive !== false).flatMap(prod =>
      (prod.packOptions || []).map(pack => ({
        product: prod,
        pack: pack,
        sku: pack.sku,
        name: `${prod.name} (${pack.size})`,
        productName: prod.name,
        size: pack.size,
        category: prod.category,
        mrp: pack.mrp,
        availableStock: getStockForSku(pack.sku)
      }))
    );
  }, [products, locationInventory]);

  // Quick-add popular packaging variants (sorted: in-stock first, up to 8 packaging options)
  const quickAddVariants = useMemo(() => {
    return [...allProductVariants].sort((a, b) => (b.availableStock > 0 ? 1 : 0) - (a.availableStock > 0 ? 1 : 0)).slice(0, 8);
  }, [allProductVariants]);

  // Real-time matching variants for billing search
  const matchingBillingVariants = useMemo(() => {
    const q = billingProductSearch.trim().toLowerCase();
    if (!q) return [];
    return allProductVariants.filter(item =>
      item.name.toLowerCase().includes(q) ||
      (item.sku && item.sku.toLowerCase().includes(q)) ||
      (item.category && item.category.toLowerCase().includes(q))
    ).slice(0, 10);
  }, [allProductVariants, billingProductSearch]);

  const handleLoadDistributorOrder = (order) => {
    setSelectedDistributorOrder(order);
    setCustomerName(order.distributorCompany || order.distributorName || '');
    setCustomerPhone(order.distributorPhone || '');
    setCustomerVehicleNo('');
    setCustomerGstin(order.distributorGstin || '');
    setCustomerAddress(order.distributorAddress || '');
    setShippingGstin(order.distributorGstin || '');
    setShippingName(order.distributorCompany || order.distributorName || '');
    setShippingPhone(order.distributorPhone || '');
    setShippingAddress(order.distributorAddress || '');
    setSameAsBillingDetails(Boolean(order.distributorAddress));
    setGstSearchResult(null);
    setGstSearchError('');
    setShippingGstSearchResult(null);
    setShippingGstSearchError('');
    setTransporterName('');
    setVehicleNo('');
    setDriverNumber('');
    setPaymentMethod('Credit');
    setB2bPaymentMode('FULL_CREDIT');
    setPartPaymentAmount('');
    setPartPaymentMethod('UPI');
    setPaymentRef('');
    setPosError('');
    setFieldErrors({});

    // Load items at wholesale distributor base rates
    const newCart = (order.items || []).map(it => {
      const batchItem = locationInventory.find(i => i.sku === it.sku);
      return {
        sku: it.sku,
        name: `${it.productName} (${it.packSize})`,
        packSize: it.packSize,
        qty: parseInt(it.quantity, 10),
        unitPrice: parseFloat(it.unitPrice || 0),
        gstRate: 18,
        isGstInclusive: true,
        batchNo: batchItem?.batchNo || '',
        availableStock: batchItem?.availableStock ?? 0
      };
    });

    setCartItems(newCart);
    setIsB2BModalOpen(false);
    toast.success(`Loaded approved B2B Order #${order.orderNumber} for ${order.distributorCompany}!`);
    setPosSuccess(`Loaded approved B2B Order #${order.orderNumber} for ${order.distributorCompany}!`);
  };

  const handleClearDistributorOrder = () => {
    setSelectedDistributorOrder(null);
    setPaymentMethod('UPI');
    setB2bPaymentMode('FULL_CREDIT');
    setPartPaymentAmount('');
    setPartPaymentMethod('UPI');
    setCartItems([]);
    setCustomerName('');
    setCustomerPhone('');
    setCustomerVehicleNo('');
    setCustomerGstin('');
    setCustomerAddress('');
    setShippingName('');
    setShippingGstin('');
    setShippingPhone('');
    setShippingAddress('');
    setSameAsBillingDetails(false);
    setGstSearchResult(null);
    setGstSearchError('');
    setShippingGstSearchResult(null);
    setShippingGstSearchError('');
    setTransporterName('');
    setVehicleNo('');
    setDriverNumber('');
    setPaymentRef('');
    setFieldErrors({});
    setPosError('');
    setPosSuccess('');
  };

  const handleUpdateQtyRaw = (index, newQty) => {
    setPosError('');
    const item = cartItems[index];
    if (!item) return;

    if (newQty === '') {
      const updated = [...cartItems];
      updated[index].qty = '';
      setCartItems(updated);
      return;
    }

    const availableStock = getStockForSku(item.sku);
    if (newQty > availableStock) {
      toast.warning(`Anti-Overbilling Protection: Only ${availableStock} units physically in stock.`);
      setPosError(`Anti-Overbilling Protection: Cannot bill ${newQty} units. Only ${availableStock} units physically in stock.`);
      const updated = [...cartItems];
      updated[index].qty = availableStock;
      setCartItems(updated);
      return;
    }

    const updated = [...cartItems];
    updated[index].qty = Math.max(0, newQty);
    setCartItems(updated);
  };

  const handleDecrementQty = (index) => {
    const item = cartItems[index];
    const current = parseInt(item.qty, 10) || 1;
    if (current <= 1) {
      handleRemoveItem(index);
    } else {
      handleUpdateQtyRaw(index, current - 1);
    }
  };

  const handleIncrementQty = (index) => {
    const item = cartItems[index];
    const current = parseInt(item.qty, 10) || 0;
    handleUpdateQtyRaw(index, current + 1);
  };

  const handleRemoveItem = (index) => {
    const updated = cartItems.filter((_, i) => i !== index);
    setCartItems(updated);
  };

  const handleUpdateUnitPrice = (index, rawVal) => {
    setPosError('');
    setCartItems(prev => prev.map((item, i) => {
      if (i !== index) return item;
      if (rawVal === '') return { ...item, unitPrice: '' };
      const num = typeof rawVal === 'number' ? rawVal : parseFloat(rawVal);
      if (isNaN(num) || num < 0) return item;
      return { ...item, unitPrice: rawVal };
    }));
  };

  // Dynamic Product-Wise Billing Totals with Discount Support
  const subtotal = cartItems.reduce((acc, i) => acc + ((parseFloat(i.unitPrice) || 0) * (parseInt(i.qty, 10) || 0)), 0);

  // Calculate discount
  let calculatedDiscount = 0;
  let discountLabel = '';

  if (discountType === 'percent') {
    const pct = Math.max(0, Math.min(100, parseFloat(discountValue) || 0));
    calculatedDiscount = (subtotal * pct) / 100;
    discountLabel = `${pct}% OFF`;
  } else if (discountType === 'amount') {
    const amt = Math.max(0, parseFloat(discountValue) || 0);
    calculatedDiscount = Math.min(subtotal, amt);
    discountLabel = `₹ ${amt} OFF`;
  } else if (discountType === 'coupon' && appliedCoupon) {
    const text = appliedCoupon.discount_percent || '';
    const matchPct = text.match(/(\d+(\.\d+)?)\s*%/);
    const matchAmt = text.match(/₹\s*(\d+(\.\d+)?)/);
    if (matchPct) {
      const pct = parseFloat(matchPct[1]);
      calculatedDiscount = (subtotal * pct) / 100;
      discountLabel = `Coupon ${appliedCoupon.promo_code} (${pct}%)`;
    } else if (matchAmt) {
      const amt = parseFloat(matchAmt[1]);
      calculatedDiscount = Math.min(subtotal, amt);
      discountLabel = `Coupon ${appliedCoupon.promo_code} (₹${amt})`;
    } else {
      calculatedDiscount = (subtotal * 10) / 100;
      discountLabel = `Coupon ${appliedCoupon.promo_code} (10%)`;
    }
  }
  calculatedDiscount = Math.round(calculatedDiscount * 100) / 100;

  const discountRatio = subtotal > 0 ? (calculatedDiscount / subtotal) : 0;
  let totalTaxable = 0;
  let totalCgst = 0;
  let totalSgst = 0;
  let calculatedGrandTotal = 0;

  cartItems.forEach(item => {
    const numQty = parseInt(item.qty, 10) || 0;
    const rawLine = (parseFloat(item.unitPrice) || 0) * numQty;
    const lineDiscount = rawLine * discountRatio;
    const lineNet = Math.max(0, rawLine - lineDiscount);
    const rate = item.gstRate || 18;
    const isIncl = item.isGstInclusive !== false;

    if (isIncl) {
      const lineTaxable = lineNet / (1 + (rate / 100));
      const lineTax = lineNet - lineTaxable;
      totalTaxable += lineTaxable;
      totalCgst += (lineTax / 2);
      totalSgst += (lineTax / 2);
      calculatedGrandTotal += lineNet;
    } else {
      const lineTax = lineNet * (rate / 100);
      totalTaxable += lineNet;
      totalCgst += (lineTax / 2);
      totalSgst += (lineTax / 2);
      calculatedGrandTotal += (lineNet + lineTax);
    }
  });

  const taxable = Math.round(totalTaxable * 100) / 100;
  const cgst = Math.round(totalCgst * 100) / 100;
  const sgst = Math.round(totalSgst * 100) / 100;
  const unroundedGrandTotal = Math.round(calculatedGrandTotal * 100) / 100;

  // Standard GST Rule of Rounding Off (Section 170 of CGST Act 2017):
  // Paise < 0.50 rounds down (e.g. 150.49 -> 150), paise >= 0.50 rounds up (e.g. 150.51 -> 151)
  const grandTotal = Math.round(unroundedGrandTotal);
  const roundOff = Math.round((grandTotal - unroundedGrandTotal) * 100) / 100;

  // Real Laravel Invoice Generation
  const handleGenerateInvoice = async (e) => {
    e.preventDefault();
    setPosError('');
    setPosSuccess('');

    if (cartItems.length === 0) {
      toast.warning('Cart is empty. Please select at least one product.');
      setPosError('Cart is empty. Please select at least one product.');
      return;
    }

    const invalidQtyItem = cartItems.find(i => !i.qty || parseInt(i.qty, 10) <= 0);
    if (invalidQtyItem) {
      toast.warning(`Please specify a valid quantity for "${invalidQtyItem.name}".`);
      setPosError(`Please specify a valid quantity for "${invalidQtyItem.name}".`);
      return;
    }

    const nameErr = validateCustomerName(customerName);
    const phoneErr = validateCustomerPhone(customerPhone);
    const gstinErr = validateCustomerGstin(customerGstin);
    const customerVehicleErr = validateVehicleNo(customerVehicleNo);
    const vehicleErr = validateVehicleNo(vehicleNo);
    const driverErr = validateOptionalPhone(driverNumber, 'driver phone number');
    const shippingGstinErr = validateCustomerGstin(shippingGstin);
    const shippingPhoneErr = validateOptionalPhone(shippingPhone, 'shipping phone number');

    // UTR validation based on Mode of Payment
    const isCredit = paymentMethod === 'Credit';
    const isFullCredit = isCredit && b2bPaymentMode === 'FULL_CREDIT';
    const activeRefMethod = isCredit
      ? (b2bPaymentMode === 'PART_CREDIT' ? partPaymentMethod : null)
      : paymentMethod;
    const refErr = (isFullCredit || !activeRefMethod || activeRefMethod === 'Cash')
      ? ''
      : validatePaymentRef(activeRefMethod, paymentRef);

    if (nameErr || phoneErr || customerVehicleErr || gstinErr || vehicleErr || driverErr || shippingGstinErr || shippingPhoneErr || refErr) {
      const firstErr = nameErr || phoneErr || customerVehicleErr || gstinErr || vehicleErr || driverErr || shippingGstinErr || shippingPhoneErr || refErr;
      setFieldErrors({
        customerName: nameErr,
        customerPhone: phoneErr,
        customerVehicleNo: customerVehicleErr,
        customerGstin: gstinErr,
        vehicleNo: vehicleErr,
        driverNumber: driverErr,
        shippingGstin: shippingGstinErr,
        shippingPhone: shippingPhoneErr,
        paymentRef: refErr
      });
      toast.error(firstErr);
      setPosError(firstErr);
      return;
    }

    // Clean phone numbers for database / SMS dispatch
    const finalPhone = normalizeOptionalPhone(customerPhone);
    const finalDriverPhone = normalizeOptionalPhone(driverNumber);
    const finalShippingPhone = normalizeOptionalPhone(shippingPhone);
    const finalCustomerVehicle = customerVehicleNo.trim() ? customerVehicleNo.trim().toUpperCase().replace(/\s+/g, '-') : '';
    const finalVehicle = vehicleNo.trim() ? vehicleNo.trim().toUpperCase().replace(/\s+/g, '-') : '';

    // Payment Settlement & Credit Calculations
    let paidAmt = grandTotal;
    let creditAmt = 0;
    let effectivePaymentMethod = paymentMethod;

    if (isCredit) {
      if (b2bPaymentMode === 'FULL_CREDIT') {
        paidAmt = 0;
        creditAmt = grandTotal;
        effectivePaymentMethod = 'Revolving Credit (30 Days)';
      } else if (b2bPaymentMode === 'PART_CREDIT') {
        const inputPaid = parseFloat(partPaymentAmount || 0);
        if (isNaN(inputPaid) || inputPaid <= 0) {
          toast.warning('Please enter a valid upfront payment amount for partial credit billing.');
          setPosError('Please enter a valid upfront payment amount for partial credit billing.');
          return;
        }
        if (inputPaid >= grandTotal) {
          toast.warning('Upfront payment is equal to or greater than the grand total. Please choose Direct Cash/UPI for 100% upfront payment.');
          setPosError('Upfront payment is equal to or greater than the grand total. Please choose Direct Cash/UPI for 100% upfront payment.');
          return;
        }
        paidAmt = inputPaid;
        creditAmt = Math.round((grandTotal - inputPaid) * 100) / 100;
        effectivePaymentMethod = `${partPaymentMethod} (₹${paidAmt.toLocaleString('en-IN')}) + Credit (₹${creditAmt.toLocaleString('en-IN')})`;
      }

      // Check Available Credit Limit
      if (creditAmt > 0 && selectedDistributorOrder) {
        const availableLimit = selectedDistributorOrder.availableCredit != null ? selectedDistributorOrder.availableCredit : 0;
        if (creditAmt > availableLimit) {
          const limitMsg = `Credit limit exceeded: Required credit ₹${creditAmt.toLocaleString('en-IN')} exceeds distributor's available limit ₹${availableLimit.toLocaleString('en-IN')}. Please collect an upfront payment of at least ₹${(creditAmt - availableLimit).toLocaleString('en-IN')}.`;
          toast.error(limitMsg);
          setPosError(limitMsg);
          return;
        }
      }
    } else {
      paidAmt = grandTotal;
      creditAmt = 0;
      effectivePaymentMethod = paymentMethod;
    }

    try {
      const result = await SalesAPI.createInvoice({
        customerName: customerName.trim(),
        customerPhone: finalPhone,
        customerVehicleNo: finalCustomerVehicle,
        customerGstin: customerGstin.trim().toUpperCase(),
        customerAddress: customerAddress.trim(),
        shippingName: shippingName.trim(),
        shippingGstin: shippingGstin.trim().toUpperCase(),
        shippingPhone: finalShippingPhone,
        shippingAddress: shippingAddress.trim(),
        transporterName: transporterName.trim(),
        vehicleNo: finalVehicle,
        driverNumber: finalDriverPhone,
        locationId: selectedLocation,
        operatorName: currentOperatorName,
        items: cartItems,
        discountAmount: calculatedDiscount,
        discountType: discountType,
        couponCode: appliedCoupon?.promo_code || null,
        paymentMethod: effectivePaymentMethod,
        paymentRef: (isFullCredit || !activeRefMethod || activeRefMethod === 'Cash') ? '' : paymentRef.trim(),
        distributorId: selectedDistributorOrder?.distributorId || null,
        distributorOrderId: selectedDistributorOrder?.id || null,
        paymentMode: isCredit ? b2bPaymentMode : 'FULL_PAID',
        paidAmount: paidAmt,
        creditAmount: creditAmt
      });

      if (result.success) {
        const createdInv = {
          id: result.invoice_number,
          customerName: customerName.trim(),
          customerPhone: finalPhone,
          customerVehicleNumber: finalCustomerVehicle,
          customerGstin: customerGstin.trim().toUpperCase(),
          customerAddress: customerAddress.trim(),
          shippingName: shippingName.trim(),
          shippingGstin: shippingGstin.trim().toUpperCase(),
          shippingPhone: finalShippingPhone,
          shippingAddress: shippingAddress.trim(),
          transporterName: transporterName.trim(),
          vehicleNo: finalVehicle,
          driverNumber: finalDriverPhone,
          location: locations.find(l => l.id === selectedLocation)?.name || '',
          operatorName: currentOperatorName,
          date: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }),
          items: cartItems.map(item => {
            const price = parseFloat(item.unitPrice || 0);
            const q = parseInt(item.qty, 10) || 1;
            return {
              name: item.name,
              sku: item.sku,
              batchNo: item.batchNo || '',
              qty: q,
              unitPrice: price,
              amount: price * q,
              total: price * q
            };
          }),
          subtotal,
          discount: calculatedDiscount,
          taxable,
          cgst,
          sgst,
          roundOff,
          grandTotal: result.grand_total || grandTotal,
          paymentMethod: effectivePaymentMethod,
          paymentStatus: creditAmt > 0 ? (paidAmt > 0 ? 'PART_CREDIT' : 'ON_CREDIT') : 'PAID',
          smsSent: true,
          pdfGenerated: true
        };

        // Reset form & B2B mode
        setSelectedDistributorOrder(null);
        setB2bPaymentMode('FULL_CREDIT');
        setPartPaymentAmount('');
        setCartItems([]);
        setCustomerName('');
        setCustomerPhone('');
        setCustomerVehicleNo('');
        setCustomerGstin('');
        setCustomerAddress('');
        setShippingName('');
        setShippingGstin('');
        setShippingPhone('');
        setShippingAddress('');
        setSameAsBillingDetails(false);
        setGstSearchResult(null);
        setGstSearchError('');
        setShippingGstSearchResult(null);
        setShippingGstSearchError('');
        setTransporterName('');
        setVehicleNo('');
        setDriverNumber('');
        setPaymentRef('');
        handleRemoveDiscount();
        setFieldErrors({});
        setActiveInvoiceForModal(createdInv);
        toast.success(`Invoice #${createdInv.id} created successfully! Depot stock decremented and B2B order updated.`);
        setPosSuccess(`Invoice #${createdInv.id} created successfully. Depot stock decremented and B2B order updated!`);
        loadData();
      }
    } catch (err) {
      toast.error(err.message || 'Error generating invoice on backend.');
      setPosError(err.message || 'Error generating invoice on backend.');
    }
  };

  // Scoped Invoices for Operator
  const operatorInvoices = isOperator
    ? invoices.filter(inv => {
      const matchesLoc = assignedDepotName && (
        (inv.location && inv.location.toLowerCase().includes(assignedDepotName.toLowerCase())) ||
        (inv.location && assignedDepotName.toLowerCase().includes(inv.location.toLowerCase()))
      );
      const matchesOp = inv.operatorName && inv.operatorName.toLowerCase() === currentOperatorName.toLowerCase();
      return matchesLoc || matchesOp;
    })
    : invoices;

  // Shift Calculations
  const shiftFilteredInvoices = operatorInvoices.filter(inv => {
    const raw = inv.rawCreatedAt || inv.createdAt || inv.date;
    const invKey = toIstDateKey(raw);
    if (!invKey) return false;

    const now = new Date();
    const todayKey = toIstDateKey(now);

    if (shiftFilter === 'today') {
      return invKey === todayKey;
    }
    if (shiftFilter === 'weekly') {
      const weekAgo = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
      const weekStartKey = toIstDateKey(weekAgo);
      return invKey >= weekStartKey && invKey <= todayKey;
    }
    if (shiftFilter === 'monthly') {
      const monthPrefix = todayKey.slice(0, 7); // YYYY-MM in IST
      return invKey.startsWith(monthPrefix) && invKey <= todayKey;
    }
    if (shiftFilter === 'custom') {
      const fromKey = shiftCustomFrom || todayKey;
      const toKey = shiftCustomTo || todayKey;
      return invKey >= fromKey && invKey <= toKey;
    }
    return true;
  });

  const shiftInvoicesCount = shiftFilteredInvoices.length;
  const shiftRevenue = shiftFilteredInvoices.reduce((acc, inv) => acc + (parseFloat(inv.grandTotal) || 0), 0);
  const shiftTaxCollected = shiftFilteredInvoices.reduce((acc, inv) => acc + ((parseFloat(inv.cgst) || 0) + (parseFloat(inv.sgst) || 0)), 0);
  const upiTotal = shiftFilteredInvoices.filter(i => (i.paymentMethod || '').toLowerCase().includes('upi')).reduce((acc, i) => acc + (parseFloat(i.grandTotal) || 0), 0);
  const cashTotal = shiftFilteredInvoices.filter(i => (i.paymentMethod || '').toLowerCase().includes('cash')).reduce((acc, i) => acc + (parseFloat(i.grandTotal) || 0), 0);
  const bankTotal = shiftFilteredInvoices.filter(i => (i.paymentMethod || '').toLowerCase().includes('bank')).reduce((acc, i) => acc + (parseFloat(i.grandTotal) || 0), 0);
  const creditTotal = shiftFilteredInvoices.filter(i => (i.paymentMethod || '').toLowerCase().includes('credit')).reduce((acc, i) => acc + (parseFloat(i.grandTotal) || 0), 0);

  // Current Date (Today Only in IST) Totals for End Shift & Reconcile
  const todayShiftInvoices = operatorInvoices.filter(inv => {
    const raw = inv.rawCreatedAt || inv.createdAt || inv.date;
    return toIstDateKey(raw) === todayIso;
  });
  const todayBillsCount = todayShiftInvoices.length;
  const todayRevenue = todayShiftInvoices.reduce((acc, inv) => acc + (parseFloat(inv.grandTotal) || 0), 0);
  const todayUpiTotal = todayShiftInvoices.filter(i => (i.paymentMethod || '').toLowerCase().includes('upi')).reduce((acc, i) => acc + (parseFloat(i.grandTotal) || 0), 0);
  const todayCashTotal = todayShiftInvoices.filter(i => (i.paymentMethod || '').toLowerCase().includes('cash')).reduce((acc, i) => acc + (parseFloat(i.grandTotal) || 0), 0);
  const todayBankTotal = todayShiftInvoices.filter(i => (i.paymentMethod || '').toLowerCase().includes('bank')).reduce((acc, i) => acc + (parseFloat(i.grandTotal) || 0), 0);
  const todayCreditTotal = todayShiftInvoices.filter(i => (i.paymentMethod || '').toLowerCase().includes('credit')).reduce((acc, i) => acc + (parseFloat(i.grandTotal) || 0), 0);

  const filteredStock = locationInventory.filter(item =>
    !stockSearchQuery ||
    item.productName.toLowerCase().includes(stockSearchQuery.toLowerCase()) ||
    item.sku.toLowerCase().includes(stockSearchQuery.toLowerCase())
  );

  if (!authUser) {
    return null;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      {/* Sleek Integrated POS Command Bar */}
      <div
        className="ub-card"
        style={{
          padding: '16px 20px',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-light)',
          boxShadow: 'var(--shadow-sm)'
        }}
      >
        {/* Top Info Row */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div style={{
              width: '44px',
              height: '44px',
              borderRadius: '12px',
              background: 'linear-gradient(135deg, rgba(0, 143, 224, 0.25) 0%, rgba(0, 200, 245, 0.35) 100%)',
              border: '1.5px solid var(--brand-cyan)',
              color: 'var(--brand-cyan)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 0 16px rgba(0, 200, 245, 0.25)',
              flexShrink: 0
            }}>
              <ShoppingCart size={22} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <h2 style={{ fontSize: '18px', color: 'var(--text-primary)', margin: 0, fontWeight: 800, fontFamily: 'var(--font-family-heading)', letterSpacing: '-0.01em' }}>
                  Sales Operator Direct POS Terminal
                </h2>
                <span style={{
                  fontSize: '11px',
                  padding: '2px 8px',
                  borderRadius: '20px',
                  backgroundColor: 'rgba(16, 185, 129, 0.15)',
                  color: '#10B981',
                  border: '1px solid rgba(16, 185, 129, 0.3)',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px'
                }}>
                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#10B981', display: 'inline-block' }} />
                  Live Station Active
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '4px', fontSize: '12px', color: 'var(--text-secondary)', flexWrap: 'wrap' }}>
                <span>Operator: <strong style={{ color: 'var(--text-primary)' }}>{currentOperatorName}</strong></span>
                <span>•</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <Warehouse size={13} color="var(--text-link)" />
                  <span>Depot: <strong style={{ color: 'var(--text-link)' }}>{locations.find(l => l.id === selectedLocation)?.name || assignedDepotName || 'Assigned Station'}</strong></span>
                </span>
              </div>
            </div>
          </div>

          {/* Right Action: B2B Order Pill & Depot Switcher if admin */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            {!isOperator && (
              <select
                value={selectedLocation}
                onChange={(e) => {
                  setSelectedLocation(e.target.value);
                  setPosError('');
                }}
                className="ub-select"
                style={{ width: 'min(100%, 240px)', height: '36px', fontSize: '12px' }}
              >
                {locations.map(loc => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name} ({loc.state || 'Depot'})
                  </option>
                ))}
              </select>
            )}

            {approvedOrders.length > 0 && (
              <button
                type="button"
                onClick={() => setIsB2BModalOpen(true)}
                style={{
                  background: 'linear-gradient(135deg, rgba(245, 180, 0, 0.15) 0%, rgba(245, 180, 0, 0.28) 100%)',
                  border: '1.5px solid var(--brand-gold)',
                  color: 'var(--text-primary)',
                  borderRadius: '20px',
                  padding: '7px 16px',
                  fontSize: '12px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: '0 0 14px rgba(245, 180, 0, 0.25)',
                  transition: 'all 0.15s ease'
                }}
              >
                <Package size={14} color="var(--brand-gold)" />
                <span>{approvedOrders.length} B2B Orders Approved</span>
              </button>
            )}
          </div>
        </div>

        {/* Bottom Tab Pills Row */}
        <div style={{
          display: 'flex',
          gap: '6px',
          paddingTop: '12px',
          borderTop: '1px solid var(--border-light)',
          overflowX: 'auto',
          WebkitOverflowScrolling: 'touch'
        }}>
          {[
            { id: 'pos_billing', label: 'Fast Sales POS', icon: ShoppingCart },
            { id: 'stock_check', label: 'Live Stock Check', icon: Warehouse },
            { id: 'sales_history', label: `Invoice Records (${invoices.length})`, icon: FileText },
            { id: 'shift_summary', label: 'Shift Summary', icon: TrendingUp }
          ].map(tab => {
            const isActive = currentTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabSwitch(tab.id)}
                style={{
                  padding: '8px 16px',
                  borderRadius: '8px',
                  border: isActive ? '1.5px solid var(--text-link)' : '1px solid var(--border-light)',
                  backgroundColor: isActive ? 'rgba(0, 143, 224, 0.12)' : 'var(--bg-surface-secondary)',
                  color: isActive ? 'var(--text-link)' : 'var(--text-secondary)',
                  fontWeight: isActive ? 800 : 600,
                  fontSize: '13px',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  whiteSpace: 'nowrap',
                  boxShadow: isActive ? '0 0 12px rgba(0, 143, 224, 0.15)' : 'none',
                  transition: 'all 0.15s ease'
                }}
              >
                <tab.icon size={15} color={isActive ? 'var(--text-link)' : 'var(--text-muted)'} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: FAST SALES POS BILLING (High-Performance Ergonomic Workstation) */}
      {/* ========================================================================= */}
      {currentTab === 'pos_billing' && (
        <div style={{ width: '100%' }}>
          <style>{`
            .pos-split-grid {
              display: grid;
              grid-template-columns: minmax(0, 1.15fr) minmax(360px, 0.85fr);
              gap: 22px;
              align-items: start;
            }
            .pos-sticky-panel {
              position: sticky;
              top: 16px;
            }
            .pos-product-card {
              transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
            }
            .pos-product-card:hover:not(:disabled) {
              transform: translateY(-2px);
              border-color: var(--brand-cyan) !important;
              box-shadow: 0 8px 20px rgba(0, 200, 245, 0.22);
            }
            .pos-payment-chip {
              transition: all 0.15s ease;
            }
            .pos-payment-chip:hover {
              border-color: var(--brand-cyan) !important;
            }
            @media (max-width: 1040px) {
              .pos-split-grid {
                grid-template-columns: 1fr;
                gap: 16px;
              }
              .pos-sticky-panel {
                position: static !important;
                top: auto !important;
              }
            }
          `}</style>

          <form onSubmit={handleGenerateInvoice} className="pos-split-grid">
            {/* LEFT COLUMN: Customer Details & Product Selection */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>

              {/* Card 1: Customer Information & Payment */}
              <div
                className="ub-card"
                style={{
                  padding: 'clamp(16px, 2.5vw, 24px)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '16px',
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-light)',
                  boxShadow: 'var(--shadow-sm)'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '12px', borderBottom: '1px solid var(--border-light)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div style={{ width: '28px', height: '28px', borderRadius: '6px', backgroundColor: 'rgba(0, 143, 224, 0.12)', color: 'var(--text-link)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <User size={16} />
                    </div>
                    <div>
                      <h3 style={{ fontSize: '15px', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                        Customer & Fleet Information
                      </h3>
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        Terminal Station: <strong style={{ color: 'var(--text-link)' }}>{locations.find(l => l.id === selectedLocation)?.name || assignedDepotName || 'Depot'}</strong>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Active B2B Distributor Order Banner */}
                {selectedDistributorOrder && (
                  <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    backgroundColor: 'rgba(6, 182, 212, 0.12)',
                    border: '1.5px solid #06B6D4',
                    padding: '12px 14px',
                    borderRadius: '8px',
                    flexWrap: 'wrap',
                    gap: '8px'
                  }}>
                    <div>
                      <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#06B6D4', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        Authorized B2B Distributor Dispatch Mode
                      </div>
                      <strong style={{ fontSize: '14px', color: 'var(--text-primary)' }}>
                        {selectedDistributorOrder.orderNumber}: {selectedDistributorOrder.distributorCompany}
                      </strong>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        Contact: {selectedDistributorOrder.distributorName} ({selectedDistributorOrder.distributorPhone}) • Avail Credit: <strong style={{ color: 'var(--brand-blue)' }}>₹{(selectedDistributorOrder.availableCredit ?? 0).toLocaleString('en-IN')}</strong>
                      </div>
                    </div>
                    <Button size="xs" variant="secondary" onClick={handleClearDistributorOrder}>
                      Cancel B2B Mode
                    </Button>
                  </div>
                )}

                {/* Optional Customer GSTIN with DB / API Auto-Fetch */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', margin: 0 }}>
                      Customer GSTIN (Optional — Auto-fills Name, Mobile &amp; Address)
                    </label>
                    {isGstSearching && (
                      <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-link)' }}>
                        Fetching GST details...
                      </span>
                    )}
                    {!isGstSearching && gstSearchResult && (
                      <span style={{ fontSize: '11px', fontWeight: 700, color: '#16A34A', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <CheckCircle2 size={13} />
                        {gstSearchResult.source === 'database' ? 'Verified from Database' : 'Verified via GST API'}
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                    <div style={{ flex: 1 }}>
                      <Input
                        placeholder="e.g. 21AABCU9603R1ZM (15-char GSTIN, optional)"
                        value={customerGstin}
                        onChange={handleGstinChange}
                        onBlur={() => {
                          if (customerGstin.trim()) {
                            const err = validateCustomerGstin(customerGstin);
                            setFieldErrors(prev => ({ ...prev, customerGstin: err }));
                            if (!err && !gstSearchResult && !isGstSearching) {
                              handleGstLookup(customerGstin);
                            }
                          }
                        }}
                        error={gstSearchError || fieldErrors.customerGstin}
                        maxLength={15}
                        style={{ marginBottom: 0, textTransform: 'uppercase', fontFamily: 'monospace' }}
                      />
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="md"
                      icon={Search}
                      disabled={isGstSearching || customerGstin.trim().length < 15}
                      onClick={() => handleGstLookup(customerGstin)}
                      style={{ height: '42px', flexShrink: 0 }}
                    >
                      {isGstSearching ? 'Fetching...' : 'Fetch GST'}
                    </Button>
                  </div>
                </div>

                {/* Customer Name & Phone */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 250px), 1fr))', gap: '12px' }}>
                  <Input
                    label="Customer / Fleet Name *"
                    placeholder="e.g. Maharathi Express Cargo"
                    value={customerName}
                    onChange={handleNameChange}
                    onBlur={() => setFieldErrors(prev => ({ ...prev, customerName: validateCustomerName(customerName) }))}
                    error={fieldErrors.customerName}
                    required
                    style={{ marginBottom: 0 }}
                  />
                  <Input
                    label="Customer Mobile (SMS Receipt)"
                    placeholder="e.g. 9437099881 or +91 9437099881 (optional)"
                    value={customerPhone}
                    onChange={handlePhoneChange}
                    onBlur={() => setFieldErrors(prev => ({ ...prev, customerPhone: validateCustomerPhone(customerPhone) }))}
                    error={fieldErrors.customerPhone}
                    maxLength={15}
                    style={{ marginBottom: 0 }}
                  />
                  <Input
                    label="Vehicle Number (Optional)"
                    placeholder="e.g. OD-05-AX-4892 (optional)"
                    value={customerVehicleNo}
                    onChange={(e) => {
                      const val = e.target.value.toUpperCase();
                      setCustomerVehicleNo(val);
                      setFieldErrors(prev => ({ ...prev, customerVehicleNo: validateVehicleNo(val) }));
                    }}
                    onBlur={() => setFieldErrors(prev => ({ ...prev, customerVehicleNo: validateVehicleNo(customerVehicleNo) }))}
                    error={fieldErrors.customerVehicleNo}
                    maxLength={20}
                    style={{ marginBottom: 0, textTransform: 'uppercase' }}
                  />
                </div>

                {/* Optional Billing Address */}
                <div className="ub-form-group" style={{ marginBottom: 0 }}>
                  <label className="ub-label">
                    <span>Billing Address (Optional)</span>
                  </label>
                  <textarea
                    className="ub-textarea"
                    rows={2}
                    placeholder="Customer / Business billing address (auto-filled from GST if available)"
                    value={customerAddress}
                    onChange={(e) => setCustomerAddress(e.target.value)}
                    style={{ resize: 'vertical', minHeight: '62px' }}
                  />
                </div>

                {/* Optional Transporter Details */}
                <div style={{ backgroundColor: 'var(--bg-surface-secondary)', padding: '14px', borderRadius: '8px', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                    <Truck size={15} color="var(--text-link)" />
                    <span style={{ fontSize: '12.5px', fontWeight: 800, color: 'var(--text-primary)' }}>
                      Transporter Details (Optional)
                    </span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))', gap: '12px' }}>
                    <Input
                      label="Transporter Name (Optional)"
                      placeholder="e.g. Kalinga Logistics"
                      value={transporterName}
                      onChange={(e) => setTransporterName(e.target.value)}
                      maxLength={150}
                      style={{ marginBottom: 0 }}
                    />
                    <Input
                      label="Vehicle Number (Optional)"
                      placeholder="e.g. OD-05-AX-4892 (or leave blank)"
                      value={vehicleNo}
                      onChange={handleVehicleChange}
                      onBlur={() => setFieldErrors(prev => ({ ...prev, vehicleNo: validateVehicleNo(vehicleNo) }))}
                      error={fieldErrors.vehicleNo}
                      maxLength={20}
                      style={{ marginBottom: 0 }}
                    />
                    <Input
                      label="Driver Number (Optional)"
                      placeholder="e.g. 9853675971"
                      value={driverNumber}
                      onChange={(e) => {
                        const sanitized = e.target.value.replace(/[^\d\+\s\-]/g, '');
                        setDriverNumber(sanitized);
                        setFieldErrors(prev => ({ ...prev, driverNumber: validateOptionalPhone(sanitized, 'driver phone number') }));
                      }}
                      onBlur={() => setFieldErrors(prev => ({ ...prev, driverNumber: validateOptionalPhone(driverNumber, 'driver phone number') }))}
                      error={fieldErrors.driverNumber}
                      maxLength={15}
                      style={{ marginBottom: 0 }}
                    />
                  </div>
                </div>

                {/* Optional Shipping Details */}
                <div style={{ backgroundColor: 'var(--bg-surface-secondary)', padding: '14px', borderRadius: '8px', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                      <Package size={15} color="var(--text-link)" />
                      <span style={{ fontSize: '12.5px', fontWeight: 800, color: 'var(--text-primary)' }}>
                        Shipping Details (Optional)
                      </span>
                    </div>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-link)', fontWeight: 700, cursor: 'pointer', margin: 0 }}>
                      <input
                        type="checkbox"
                        checked={sameAsBillingDetails}
                        onChange={(e) => setSameAsBillingDetails(e.target.checked)}
                      />
                      Same as Billing Details
                    </label>
                  </div>

                  {/* Shipping GSTIN (Optional) */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', margin: 0 }}>
                        Shipping GSTIN (Optional — Same or Separate from Billing)
                      </label>
                      {isShippingGstSearching && (
                        <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-link)' }}>
                          Fetching GST details...
                        </span>
                      )}
                      {!isShippingGstSearching && shippingGstSearchResult && (
                        <span style={{ fontSize: '11px', fontWeight: 700, color: '#16A34A', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <CheckCircle2 size={13} />
                          {shippingGstSearchResult.source === 'database' ? 'Verified from Database' : 'Verified via GST API'}
                        </span>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                      <div style={{ flex: 1 }}>
                        <Input
                          placeholder="e.g. 21AABCU9603R1ZM (optional)"
                          value={shippingGstin}
                          onChange={(e) => handleGstinChange(e, 'shipping')}
                          onBlur={() => {
                            if (shippingGstin.trim()) {
                              const err = validateCustomerGstin(shippingGstin);
                              setFieldErrors(prev => ({ ...prev, shippingGstin: err }));
                              if (!err && !sameAsBillingDetails && !shippingGstSearchResult && !isShippingGstSearching) {
                                handleGstLookup(shippingGstin, 'shipping');
                              }
                            }
                          }}
                          error={shippingGstSearchError || fieldErrors.shippingGstin}
                          maxLength={15}
                          style={{ marginBottom: 0, textTransform: 'uppercase', fontFamily: 'monospace' }}
                        />
                      </div>
                      <Button
                        type="button"
                        variant="secondary"
                        size="md"
                        icon={Search}
                        disabled={isShippingGstSearching || shippingGstin.trim().length < 15}
                        onClick={() => handleGstLookup(shippingGstin, 'shipping')}
                        style={{ height: '42px', flexShrink: 0 }}
                      >
                        {isShippingGstSearching ? 'Fetching...' : 'Fetch GST'}
                      </Button>
                    </div>
                  </div>

                  {/* Shipping Name & Phone */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))', gap: '12px' }}>
                    <Input
                      label="Shipping Name (Optional)"
                      placeholder="Consignee / Recipient Name"
                      value={shippingName}
                      onChange={(e) => {
                        setSameAsBillingDetails(false);
                        setShippingName(e.target.value);
                      }}
                      maxLength={150}
                      style={{ marginBottom: 0 }}
                    />
                    <Input
                      label="Shipping Phone No (Optional)"
                      placeholder="e.g. 9853675971"
                      value={shippingPhone}
                      onChange={(e) => {
                        setSameAsBillingDetails(false);
                        const sanitized = e.target.value.replace(/[^\d\+\s\-]/g, '');
                        setShippingPhone(sanitized);
                        setFieldErrors(prev => ({ ...prev, shippingPhone: validateOptionalPhone(sanitized, 'shipping phone number') }));
                      }}
                      onBlur={() => setFieldErrors(prev => ({ ...prev, shippingPhone: validateOptionalPhone(shippingPhone, 'shipping phone number') }))}
                      error={fieldErrors.shippingPhone}
                      maxLength={15}
                      style={{ marginBottom: 0 }}
                    />
                  </div>

                  {/* Shipping Address */}
                  <div className="ub-form-group" style={{ marginBottom: 0 }}>
                    <label className="ub-label">
                      <span>Shipping Address (Optional)</span>
                    </label>
                    <textarea
                      className="ub-textarea"
                      rows={2}
                      placeholder="Delivery / Shipping address (optional)"
                      value={shippingAddress}
                      onChange={(e) => {
                        setSameAsBillingDetails(false);
                        setShippingAddress(e.target.value);
                      }}
                      style={{ resize: 'vertical', minHeight: '62px' }}
                    />
                  </div>
                </div>

                {/* Mode of Payment */}
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '6px', color: 'var(--text-secondary)' }}>
                    Mode of Payment
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))', gap: '8px' }}>
                    {[
                      { value: 'UPI', label: 'UPI / QR', icon: Sparkles },
                      { value: 'Cash', label: 'Direct Cash', icon: DollarSign },
                      { value: 'Bank Transfer', label: 'Bank Transfer', icon: Warehouse },
                      { value: 'Credit', label: 'Revolving Credit', icon: CreditCard }
                    ].map(m => {
                      const isSel = paymentMethod === m.value;
                      return (
                        <button
                          key={m.value}
                          type="button"
                          className="pos-payment-chip"
                          onClick={() => {
                            setPaymentMethod(m.value);
                            if (m.value === 'Credit') {
                              setB2bPaymentMode('FULL_CREDIT');
                            } else {
                              setB2bPaymentMode('FULL_PAID');
                            }
                            setFieldErrors(prev => ({ ...prev, paymentRef: '' }));
                            setPosError('');
                          }}
                          style={{
                            padding: '10px 10px',
                            borderRadius: '6px',
                            border: isSel ? '1.5px solid var(--text-link)' : '1px solid var(--border-medium)',
                            backgroundColor: isSel ? 'rgba(0, 143, 224, 0.12)' : 'var(--bg-surface)',
                            color: isSel ? 'var(--text-link)' : 'var(--text-secondary)',
                            fontWeight: isSel ? 800 : 500,
                            fontSize: '11.5px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '6px',
                            boxShadow: isSel ? '0 0 10px rgba(0, 143, 224, 0.15)' : 'none'
                          }}
                        >
                          <m.icon size={14} color={isSel ? 'var(--text-link)' : 'var(--text-muted)'} />
                          <span>{m.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Credit Settlement Options - Shown only when Mode of Payment is Credit */}
                {paymentMethod === 'Credit' && (
                  <div style={{ backgroundColor: 'var(--bg-app)', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-medium)' }}>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '8px' }}>
                      Credit Settlement Options
                    </label>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))', gap: '8px', marginBottom: b2bPaymentMode === 'PART_CREDIT' ? '10px' : 0 }}>
                      <button
                        type="button"
                        onClick={() => {
                          setB2bPaymentMode('FULL_CREDIT');
                          setFieldErrors(prev => ({ ...prev, paymentRef: '' }));
                          setPosError('');
                        }}
                        style={{
                          padding: '10px 8px',
                          borderRadius: '6px',
                          fontSize: '11px',
                          fontWeight: 700,
                          border: b2bPaymentMode === 'FULL_CREDIT' ? '2px solid var(--brand-blue)' : '1px solid var(--border-medium)',
                          backgroundColor: b2bPaymentMode === 'FULL_CREDIT' ? 'rgba(0, 143, 224, 0.12)' : 'var(--bg-surface)',
                          color: b2bPaymentMode === 'FULL_CREDIT' ? 'var(--text-link)' : 'var(--text-secondary)',
                          cursor: 'pointer',
                          transition: 'all 150ms ease'
                        }}
                      >
                        100% Revolving Credit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setB2bPaymentMode('PART_CREDIT');
                          setPosError('');
                        }}
                        style={{
                          padding: '10px 8px',
                          borderRadius: '6px',
                          fontSize: '11px',
                          fontWeight: 700,
                          border: b2bPaymentMode === 'PART_CREDIT' ? '2px solid var(--brand-blue)' : '1px solid var(--border-medium)',
                          backgroundColor: b2bPaymentMode === 'PART_CREDIT' ? 'rgba(0, 143, 224, 0.12)' : 'var(--bg-surface)',
                          color: b2bPaymentMode === 'PART_CREDIT' ? 'var(--text-link)' : 'var(--text-secondary)',
                          cursor: 'pointer',
                          transition: 'all 150ms ease'
                        }}
                      >
                        Split Part Payment
                      </button>
                    </div>

                    {b2bPaymentMode === 'PART_CREDIT' && (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))', gap: '10px', marginTop: '10px', paddingTop: '10px', borderTop: '1px solid var(--border-medium)', alignItems: 'flex-start' }}>
                        <Input
                          label="Upfront Paid (₹) *"
                          type="number"
                          min="1"
                          step="any"
                          placeholder="e.g. 15000"
                          value={partPaymentAmount}
                          onChange={e => setPartPaymentAmount(e.target.value)}
                          required
                          style={{ marginBottom: 0 }}
                        />
                        <div>
                          <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, marginBottom: '6px', color: 'var(--text-secondary)' }}>
                            Upfront Mode *
                          </label>
                          <Select
                            value={partPaymentMethod}
                            onChange={e => {
                              setPartPaymentMethod(e.target.value);
                              setFieldErrors(prev => ({ ...prev, paymentRef: '' }));
                            }}
                            options={[
                              { label: 'UPI / QR', value: 'UPI' },
                              { label: 'Bank Transfer', value: 'Bank Transfer' },
                              { label: 'Direct Cash', value: 'Cash' }
                            ]}
                            style={{ marginBottom: 0 }}
                          />
                        </div>
                        <div>
                          <span style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>
                            Remaining on Credit
                          </span>
                          <strong style={{ fontSize: '14px', color: '#EF4444', display: 'block', paddingTop: '6px' }}>
                            ₹ {Math.max(0, grandTotal - (parseFloat(partPaymentAmount) || 0)).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </strong>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Dynamic UTR / Payment Ref Input for Digital / Bank Payments */}
                {((paymentMethod !== 'Cash' && paymentMethod !== 'Credit') || (paymentMethod === 'Credit' && b2bPaymentMode === 'PART_CREDIT' && partPaymentMethod !== 'Cash')) && (
                  <div>
                    <Input
                      label={
                        paymentMethod === 'Credit'
                          ? (partPaymentMethod.includes('UPI') ? 'Upfront UPI UTR / Transaction Ref No *' : 'Upfront Bank UTR / IMPS Reference No *')
                          : (paymentMethod.includes('UPI') ? 'UPI UTR / Transaction Ref No *' : 'Bank UTR / IMPS Reference No *')
                      }
                      placeholder={
                        (paymentMethod === 'Credit' ? partPaymentMethod : paymentMethod).includes('UPI')
                          ? 'e.g. 423456789012 (12-digit UPI UTR)'
                          : 'e.g. HDFCR5202609021234'
                      }
                      value={paymentRef}
                      onChange={(e) => {
                        setPaymentRef(e.target.value);
                        if (fieldErrors.paymentRef) {
                          setFieldErrors(prev => ({ ...prev, paymentRef: '' }));
                        }
                      }}
                      onBlur={() => {
                        const refMethod = paymentMethod === 'Credit' ? partPaymentMethod : paymentMethod;
                        setFieldErrors(prev => ({ ...prev, paymentRef: validatePaymentRef(refMethod, paymentRef) }));
                      }}
                      error={fieldErrors.paymentRef}
                      required
                      style={{ marginBottom: 0 }}
                    />
                  </div>
                )}
              </div>

              {/* Card 2: Product Search & Quick Add Section */}
              <div
                className="ub-card"
                style={{
                  padding: 'clamp(16px, 2.5vw, 24px)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '14px',
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-light)',
                  boxShadow: 'var(--shadow-sm)'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '12px', borderBottom: '1px solid var(--border-light)', flexWrap: 'wrap', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div style={{ width: '28px', height: '28px', borderRadius: '6px', backgroundColor: 'rgba(0, 143, 224, 0.12)', color: 'var(--text-link)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Package size={16} />
                    </div>
                    <div>
                      <h3 style={{ fontSize: '15px', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                        Product Entry & Quick Add
                      </h3>
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        Live inventory reflects {locations.find(l => l.id === selectedLocation)?.name || 'Depot'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Search Bar with Autocomplete Dropdown */}
                <div style={{ position: 'relative' }}>
                  <Input
                    placeholder="Search product by name, SKU, or pack size (e.g. Smart Bucket, 5L, 210L Barrel)..."
                    value={billingProductSearch}
                    onChange={(e) => setBillingProductSearch(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const firstInStock = matchingBillingVariants.find(v => v.availableStock > 0);
                        if (firstInStock) {
                          handleAddToCart(firstInStock.product, firstInStock.pack);
                          setBillingProductSearch('');
                        } else if (matchingBillingVariants.length > 0) {
                          toast.error(`"${matchingBillingVariants[0].name}" is currently OUT OF STOCK.`);
                          setPosError(`"${matchingBillingVariants[0].name}" is currently OUT OF STOCK.`);
                        }
                      } else if (e.key === 'Escape') {
                        setBillingProductSearch('');
                      }
                    }}
                    icon={Search}
                    style={{ marginBottom: 0 }}
                  />
                  {billingProductSearch && (
                    <button
                      type="button"
                      onClick={() => setBillingProductSearch('')}
                      style={{
                        position: 'absolute',
                        right: '10px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        color: 'var(--text-muted)',
                        cursor: 'pointer',
                        padding: '6px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                      title="Clear search"
                    >
                      <X size={16} />
                    </button>
                  )}

                  {/* Autocomplete Dropdown */}
                  {billingProductSearch.trim() && (
                    <div style={{
                      position: 'absolute',
                      top: '100%',
                      left: 0,
                      right: 0,
                      zIndex: 60,
                      backgroundColor: 'var(--bg-surface)',
                      border: '1.5px solid var(--brand-blue)',
                      borderRadius: '8px',
                      boxShadow: '0 12px 28px rgba(0, 0, 0, 0.45), 0 0 14px rgba(0, 200, 245, 0.15)',
                      marginTop: '4px',
                      maxHeight: '260px',
                      overflowY: 'auto'
                    }}>
                      {matchingBillingVariants.length === 0 ? (
                        <div style={{ padding: '14px', fontSize: '12px', color: 'var(--text-muted)', textAlign: 'center' }}>
                          No products found matching "<strong>{billingProductSearch}</strong>"
                        </div>
                      ) : (
                        matchingBillingVariants.map((item, idx) => {
                          const isOutOfStock = item.availableStock <= 0;
                          return (
                            <div
                              key={item.sku || idx}
                              onClick={() => {
                                if (!isOutOfStock) {
                                  handleAddToCart(item.product, item.pack);
                                  setBillingProductSearch('');
                                } else {
                                  toast.error(`"${item.name}" is OUT OF STOCK at this location.`);
                                  setPosError(`"${item.name}" is OUT OF STOCK at this location.`);
                                }
                              }}
                              style={{
                                padding: '10px 14px',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                borderBottom: '1px solid var(--border-light)',
                                cursor: isOutOfStock ? 'not-allowed' : 'pointer',
                                backgroundColor: isOutOfStock ? 'rgba(239, 68, 68, 0.05)' : 'transparent',
                                transition: 'background-color 0.15s ease'
                              }}
                              onMouseEnter={(e) => {
                                if (!isOutOfStock) e.currentTarget.style.backgroundColor = 'var(--bg-surface-secondary)';
                              }}
                              onMouseLeave={(e) => {
                                if (!isOutOfStock) e.currentTarget.style.backgroundColor = 'transparent';
                              }}
                            >
                              <div>
                                <strong style={{ fontSize: '13px', color: 'var(--text-primary)', display: 'block' }}>
                                  {item.name}
                                </strong>
                                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                                  {item.category} • SKU: {item.sku}
                                </span>
                              </div>
                              <div style={{ textAlign: 'right' }}>
                                <strong style={{ fontSize: '14px', color: 'var(--brand-blue)', display: 'block' }}>
                                  ₹ {item.mrp?.toLocaleString('en-IN')}
                                </strong>
                                <span style={{ fontSize: '11px', fontWeight: 700, color: isOutOfStock ? '#EF4444' : '#10B981' }}>
                                  {isOutOfStock ? '0 in stock' : `${item.availableStock} in stock`}
                                </span>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>

                {/* Popular Packaging Variants Grid (Tap to Add) */}
                {quickAddVariants.length > 0 && (
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <span style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Sparkles size={13} color="var(--brand-cyan)" />
                        <span>Quick 1-Tap Catalog Packs:</span>
                      </span>
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        Tap any pack to add
                      </span>
                    </div>

                    <div style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 180px), 1fr))',
                      gap: '8px'
                    }}>
                      {quickAddVariants.map(v => {
                        const isOutOfStock = v.availableStock <= 0;
                        const isLow = v.availableStock > 0 && v.availableStock <= 15;
                        return (
                          <button
                            key={v.sku}
                            type="button"
                            disabled={isOutOfStock}
                            onClick={() => handleAddToCart(v.product, v.pack)}
                            className="pos-product-card"
                            style={{
                              padding: '10px 12px',
                              backgroundColor: 'var(--bg-surface-secondary)',
                              border: isOutOfStock
                                ? '1px dashed var(--border-medium)'
                                : isLow
                                  ? '1.5px solid var(--status-warning)'
                                  : '1.5px solid var(--border-medium)',
                              borderRadius: '8px',
                              textAlign: 'left',
                              cursor: isOutOfStock ? 'not-allowed' : 'pointer',
                              display: 'flex',
                              flexDirection: 'column',
                              justifyContent: 'space-between',
                              gap: '6px',
                              opacity: isOutOfStock ? 0.6 : 1
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '4px' }}>
                              <strong style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.3 }}>
                                {v.productName}
                              </strong>
                              <span style={{ fontSize: '10px', fontWeight: 800, padding: '2px 5px', borderRadius: '4px', backgroundColor: 'rgba(0, 143, 224, 0.12)', color: 'var(--text-link)', flexShrink: 0 }}>
                                {v.size}
                              </span>
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '2px', paddingTop: '4px', borderTop: '1px solid var(--border-light)' }}>
                              <strong style={{ fontSize: '13.5px', fontWeight: 800, color: 'var(--text-link)' }}>
                                ₹ {v.mrp?.toLocaleString('en-IN')}
                              </strong>
                              <span style={{
                                fontSize: '10px',
                                fontWeight: 700,
                                padding: '1px 5px',
                                borderRadius: '4px',
                                backgroundColor: isOutOfStock ? 'rgba(239, 68, 68, 0.15)' : isLow ? 'rgba(245, 158, 11, 0.15)' : 'rgba(16, 185, 129, 0.15)',
                                color: isOutOfStock ? '#EF4444' : isLow ? '#F59E0B' : '#10B981',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '3px'
                              }}>
                                <span style={{ width: '4px', height: '4px', borderRadius: '50%', backgroundColor: isOutOfStock ? '#EF4444' : isLow ? '#F59E0B' : '#10B981' }} />
                                {isOutOfStock ? '0 stock' : `${v.availableStock}`}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT COLUMN: Live Tax Invoice Draft Slip (Sticky on Desktop) */}
            <div
              className="ub-card pos-sticky-panel"
              style={{
                padding: 'clamp(16px, 2.5vw, 24px)',
                background: 'var(--bg-surface)',
                border: '1.5px solid var(--border-medium)',
                boxShadow: 'var(--shadow-md)',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px'
              }}
            >
              {/* Slip Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '12px', borderBottom: '1px solid var(--border-light)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div style={{ width: '32px', height: '32px', borderRadius: '8px', backgroundColor: 'rgba(0, 143, 224, 0.12)', color: 'var(--text-link)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <FileText size={18} />
                  </div>
                  <div>
                    <h3 style={{ fontSize: '16px', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                      Live Invoice Draft
                    </h3>
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                      {cartItems.length} {cartItems.length === 1 ? 'item' : 'items'} • {cartItems.reduce((acc, i) => acc + (parseInt(i.qty, 10) || 0), 0)} units total
                    </span>
                  </div>
                </div>

                {cartItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCartItems([])}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#EF4444',
                      fontSize: '11px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                    title="Clear invoice cart"
                  >
                    <Trash2 size={13} />
                    <span>Clear</span>
                  </button>
                )}
              </div>

              {/* Cart Items Container */}
              {cartItems.length === 0 ? (
                <div style={{ padding: '36px 16px', textAlign: 'center', borderRadius: '10px', border: '1.5px dashed var(--border-medium)', backgroundColor: 'var(--bg-surface-secondary)' }}>
                  <ShoppingCart size={36} color="var(--text-link)" style={{ margin: '0 auto 10px', opacity: 0.6 }} />
                  <strong style={{ fontSize: '14px', color: 'var(--text-primary)', display: 'block', marginBottom: '4px' }}>
                    Invoice Cart is Empty
                  </strong>
                  <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: 0 }}>
                    Search products or tap quick-add packs on the left to start billing.
                  </p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '300px', overflowY: 'auto', paddingRight: '4px' }}>
                  {cartItems.map((item, index) => (
                    <div
                      key={item.sku || index}
                      style={{
                        padding: '10px 12px',
                        borderRadius: '8px',
                        backgroundColor: 'var(--bg-surface-secondary)',
                        border: '1px solid var(--border-light)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '10px'
                      }}
                    >
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <strong
                          title={item.name}
                          style={{ fontSize: '13px', color: 'var(--text-primary)', display: 'block', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}
                        >
                          {item.name}
                        </strong>
                        <span style={{ fontSize: '10.5px', color: 'var(--text-muted)', fontWeight: 600 }}>
                          {item.gstRate || 18}% GST
                        </span>
                      </div>

                      {/* Inline Unit Price */}
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', flexShrink: 0 }}>
                        <span style={{ fontSize: '11px', color: 'var(--text-link)', fontWeight: 700 }}>₹</span>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={item.unitPrice}
                          onChange={(e) => handleUpdateUnitPrice(index, e.target.value)}
                          onBlur={() => {
                            const parsed = parseFloat(item.unitPrice);
                            handleUpdateUnitPrice(index, isNaN(parsed) || parsed < 0 ? 0 : parsed);
                          }}
                          aria-label={`Unit price for ${item.name}`}
                          title="Edit unit price"
                          style={{
                            width: '66px',
                            height: '28px',
                            padding: '0 6px',
                            borderRadius: '6px',
                            border: '1px solid var(--border-medium)',
                            backgroundColor: 'var(--bg-surface)',
                            color: 'var(--text-link)',
                            fontSize: '12px',
                            fontWeight: 700,
                            outline: 'none'
                          }}
                        />
                      </div>

                      {/* Stepper */}
                      <div style={{ display: 'inline-flex', alignItems: 'center', border: '1px solid var(--border-medium)', borderRadius: '6px', overflow: 'hidden', backgroundColor: 'var(--bg-surface)' }}>
                        <button
                          type="button"
                          onClick={() => handleDecrementQty(index)}
                          style={{
                            width: '28px',
                            height: '28px',
                            border: 'none',
                            backgroundColor: 'var(--bg-surface-secondary)',
                            color: 'var(--text-primary)',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}
                        >
                          <Minus size={13} />
                        </button>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={item.qty}
                          onChange={(e) => {
                            const val = e.target.value.replace(/\D/g, '');
                            handleUpdateQtyRaw(index, val === '' ? '' : parseInt(val, 10));
                          }}
                          onBlur={() => {
                            if (!item.qty || parseInt(item.qty, 10) < 1) handleUpdateQtyRaw(index, 1);
                          }}
                          style={{
                            width: '36px',
                            height: '28px',
                            textAlign: 'center',
                            border: 'none',
                            borderLeft: '1px solid var(--border-light)',
                            borderRight: '1px solid var(--border-light)',
                            fontWeight: 800,
                            fontSize: '13px',
                            backgroundColor: 'var(--bg-surface)',
                            color: 'var(--text-primary)'
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => handleIncrementQty(index)}
                          style={{
                            width: '28px',
                            height: '28px',
                            border: 'none',
                            backgroundColor: 'var(--bg-surface-secondary)',
                            color: 'var(--text-primary)',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}
                        >
                          <Plus size={13} />
                        </button>
                      </div>

                      {/* Item Total */}
                      <strong style={{ fontSize: '13.5px', fontWeight: 800, color: 'var(--text-link)', minWidth: '65px', textAlign: 'right' }}>
                        ₹ {((parseFloat(item.unitPrice) || 0) * (parseInt(item.qty, 10) || 0)).toLocaleString('en-IN')}
                      </strong>

                      {/* Remove */}
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(index)}
                        style={{ background: 'none', border: 'none', color: '#EF4444', cursor: 'pointer', padding: '4px' }}
                        title="Remove item"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Counter Discounts & Coupons */}
              <div style={{
                padding: '12px',
                backgroundColor: 'var(--bg-surface-secondary)',
                borderRadius: '8px',
                border: '1px solid var(--border-light)'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Tag size={13} color="var(--text-link)" />
                    <strong style={{ fontSize: '12px', color: 'var(--text-primary)' }}>
                      Counter Discount & Coupon
                    </strong>
                  </div>
                  {discountType !== 'none' && (
                    <button
                      type="button"
                      onClick={handleRemoveDiscount}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--status-danger)',
                        fontSize: '11px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '2px'
                      }}
                    >
                      <X size={12} /> Clear
                    </button>
                  )}
                </div>

                {/* Discount Tabs */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '4px', marginBottom: '8px', backgroundColor: 'var(--bg-surface)', padding: '2px', borderRadius: '6px', border: '1px solid var(--border-light)' }}>
                  {[
                    { id: 'none', label: 'None' },
                    { id: 'percent', label: 'Percent %' },
                    { id: 'amount', label: 'Fixed ₹' },
                    { id: 'coupon', label: 'Coupon' }
                  ].map(mode => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => {
                        setDiscountType(mode.id);
                        if (mode.id === 'none') {
                          setDiscountValue('');
                          setAppliedCoupon(null);
                        }
                      }}
                      style={{
                        padding: '5px 2px',
                        fontSize: '10.5px',
                        fontWeight: discountType === mode.id ? 800 : 500,
                        borderRadius: '4px',
                        border: 'none',
                        backgroundColor: discountType === mode.id ? 'var(--brand-blue)' : 'transparent',
                        color: discountType === mode.id ? '#FFFFFF' : 'var(--text-secondary)',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                        textAlign: 'center'
                      }}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>

                {/* Percent Mode */}
                {discountType === 'percent' && (
                  <div>
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center', marginBottom: '6px' }}>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        placeholder="Discount % (e.g. 10)"
                        value={discountValue}
                        onChange={(e) => setDiscountValue(e.target.value)}
                        style={{
                          flex: 1,
                          padding: '6px 10px',
                          fontSize: '12px',
                          borderRadius: '4px',
                          border: '1px solid var(--border-medium)',
                          fontWeight: 600,
                          backgroundColor: 'var(--bg-surface)',
                          color: 'var(--text-primary)'
                        }}
                      />
                      <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--brand-cyan)' }}>% OFF</span>
                    </div>
                    <div style={{ display: 'flex', gap: '4px' }}>
                      {[5, 10, 15, 20].map(pct => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => setDiscountValue(pct)}
                          style={{
                            flex: 1,
                            padding: '4px 0',
                            fontSize: '11px',
                            borderRadius: '4px',
                            border: Number(discountValue) === pct ? '1.5px solid var(--brand-cyan)' : '1px solid var(--border-light)',
                            backgroundColor: Number(discountValue) === pct ? 'rgba(0, 200, 245, 0.2)' : 'var(--bg-surface)',
                            color: Number(discountValue) === pct ? 'var(--brand-cyan)' : 'var(--text-secondary)',
                            cursor: 'pointer',
                            fontWeight: 700
                          }}
                        >
                          {pct}%
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Amount Mode */}
                {discountType === 'amount' && (
                  <div>
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center', marginBottom: '6px' }}>
                      <input
                        type="number"
                        min="0"
                        max={subtotal}
                        placeholder="Discount in ₹ (e.g. 100)"
                        value={discountValue}
                        onChange={(e) => setDiscountValue(e.target.value)}
                        style={{
                          flex: 1,
                          padding: '6px 10px',
                          fontSize: '12px',
                          borderRadius: '4px',
                          border: '1px solid var(--border-medium)',
                          backgroundColor: 'var(--bg-surface)',
                          color: 'var(--text-primary)',
                          fontWeight: 600
                        }}
                      />
                      <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--brand-cyan)' }}>₹ OFF</span>
                    </div>
                    <div style={{ display: 'flex', gap: '4px' }}>
                      {[50, 100, 200, 500].map(amt => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setDiscountValue(amt)}
                          style={{
                            flex: 1,
                            padding: '4px 0',
                            fontSize: '11px',
                            borderRadius: '4px',
                            border: Number(discountValue) === amt ? '1.5px solid var(--brand-cyan)' : '1px solid var(--border-light)',
                            backgroundColor: Number(discountValue) === amt ? 'rgba(0, 200, 245, 0.2)' : 'var(--bg-surface)',
                            color: Number(discountValue) === amt ? 'var(--brand-cyan)' : 'var(--text-secondary)',
                            cursor: 'pointer',
                            fontWeight: 700
                          }}
                        >
                          ₹{amt}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Coupon Mode */}
                {discountType === 'coupon' && (
                  <div>
                    {appliedCoupon ? (
                      <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        backgroundColor: 'rgba(16, 185, 129, 0.12)',
                        border: '1px solid #10B981',
                        padding: '8px 10px',
                        borderRadius: '6px'
                      }}>
                        <div>
                          <strong style={{ fontSize: '12px', color: '#10B981', display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <Sparkles size={13} /> {appliedCoupon.promo_code}
                          </strong>
                          <span style={{ fontSize: '10.5px', color: 'var(--text-secondary)' }}>
                            {appliedCoupon.title}
                          </span>
                        </div>
                        <button type="button" onClick={handleRemoveDiscount} style={{ background: 'none', border: 'none', color: '#EF4444', cursor: 'pointer' }}>
                          <X size={15} />
                        </button>
                      </div>
                    ) : (
                      <div>
                        <div style={{ display: 'flex', gap: '6px', marginBottom: '6px' }}>
                          <input
                            type="text"
                            placeholder="PROMO CODE (e.g. FESTIVE10)"
                            value={couponCodeInput}
                            onChange={(e) => setCouponCodeInput(e.target.value.toUpperCase())}
                            style={{
                              flex: 1,
                              padding: '6px 10px',
                              fontSize: '11px',
                              borderRadius: '4px',
                              border: '1px solid var(--border-medium)',
                              backgroundColor: 'var(--bg-surface)',
                              color: 'var(--text-primary)',
                              fontWeight: 700,
                              textTransform: 'uppercase'
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => handleApplyCouponByCode()}
                            style={{
                              padding: '6px 12px',
                              backgroundColor: 'var(--brand-blue)',
                              color: '#FFFFFF',
                              border: 'none',
                              borderRadius: '4px',
                              fontSize: '11px',
                              fontWeight: 700,
                              cursor: 'pointer'
                            }}
                          >
                            Apply
                          </button>
                        </div>
                        {couponError && (
                          <span style={{ fontSize: '10.5px', color: 'var(--status-danger)', display: 'block', marginBottom: '4px' }}>
                            {couponError}
                          </span>
                        )}
                        {availableCoupons.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '6px' }}>
                            {availableCoupons.map(promo => (
                              <button
                                key={promo.id}
                                type="button"
                                onClick={() => handleApplyCouponByCode(promo.promo_code)}
                                style={{
                                  padding: '3px 6px',
                                  backgroundColor: 'var(--bg-surface)',
                                  border: '1px dashed var(--brand-blue)',
                                  borderRadius: '4px',
                                  fontSize: '10px',
                                  color: 'var(--brand-cyan)',
                                  cursor: 'pointer',
                                  fontWeight: 600
                                }}
                              >
                                {promo.promo_code}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Live Calculations Breakdown */}
              <div style={{ backgroundColor: 'var(--bg-surface-secondary)', padding: '12px 14px', borderRadius: '8px', fontSize: '12px', border: '1px solid var(--border-light)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', color: 'var(--text-secondary)' }}>
                  <span>Gross Subtotal:</span>
                  <strong style={{ color: 'var(--text-primary)' }}>₹ {subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong>
                </div>
                {calculatedDiscount > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', color: '#10B981', fontWeight: 700 }}>
                    <span>Discount ({discountLabel}):</span>
                    <span>- ₹ {calculatedDiscount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', color: 'var(--text-secondary)' }}>
                  <span>Taxable Base Value:</span>
                  <strong style={{ color: 'var(--text-primary)' }}>₹ {taxable.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', color: 'var(--text-muted)', fontSize: '11px' }}>
                  <span>Central GST (CGST):</span>
                  <span style={{ color: 'var(--text-secondary)' }}>₹ {cgst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', color: 'var(--text-muted)', fontSize: '11px' }}>
                  <span>State GST (SGST):</span>
                  <span style={{ color: 'var(--text-secondary)' }}>₹ {sgst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>
                {Math.abs(roundOff) > 0.001 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '11px', fontWeight: 700 }}>
                    <span style={{ color: 'var(--text-muted)' }}>Round Off:</span>
                    <span style={{ color: roundOff >= 0 ? '#10B981' : '#F59E0B' }}>
                      {roundOff >= 0 ? `+ ₹ ${roundOff.toFixed(2)}` : `- ₹ ${Math.abs(roundOff).toFixed(2)}`}
                    </span>
                  </div>
                )}
              </div>

              {/* Total Payable Box */}
              <div style={{
                background: 'linear-gradient(135deg, rgba(0, 143, 224, 0.1) 0%, rgba(0, 200, 245, 0.16) 100%)',
                border: '1.5px solid var(--text-link)',
                borderRadius: '10px',
                padding: '12px 16px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                boxShadow: 'var(--shadow-sm)'
              }}>
                <div>
                  <span style={{ fontSize: '10.5px', fontWeight: 800, color: 'var(--text-link)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block' }}>
                    Grand Total Payable
                  </span>
                  <span style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>
                    {Math.abs(roundOff) > 0.001 ? 'Rounded to Nearest ₹1 (GST Rule)' : 'All Taxes Included'}
                  </span>
                </div>
                <strong style={{ fontSize: '24px', fontWeight: 900, color: 'var(--text-primary)', fontFamily: 'var(--font-family-heading)' }}>
                  ₹ {grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </strong>
              </div>

              {/* Submit Action */}
              <button
                type="submit"
                disabled={cartItems.length === 0}
                style={{
                  width: '100%',
                  height: '46px',
                  borderRadius: '8px',
                  border: 'none',
                  background: cartItems.length === 0 ? 'var(--bg-surface-tertiary)' : 'linear-gradient(135deg, #008FE0 0%, #00C8F5 100%)',
                  color: cartItems.length === 0 ? 'var(--text-muted)' : '#FFFFFF',
                  fontWeight: 800,
                  fontSize: '14px',
                  cursor: cartItems.length === 0 ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  boxShadow: cartItems.length === 0 ? 'none' : '0 4px 20px rgba(0, 200, 245, 0.35)',
                  transition: 'all 0.2s ease'
                }}
              >
                <CheckCircle2 size={18} />
                <span>Generate Tax Invoice & Send SMS</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: LIVE STOCK CHECK */}
      {/* ========================================================================= */}
      {currentTab === 'stock_check' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
            <div style={{ width: '320px' }}>
              <Input
                placeholder="Search SKU or fluid variant..."
                value={stockSearchQuery}
                onChange={(e) => setStockSearchQuery(e.target.value)}
              />
            </div>
            <Button size="sm" variant="secondary" icon={RefreshCw} onClick={loadData}>
              Refresh Stock
            </Button>
          </div>

          <DataTable
            title={`Live Inventory Overview (${locations.find(l => l.id === selectedLocation)?.name || 'All Depots'})`}
            data={filteredStock}
            columns={[
              {
                header: 'Product & SKU', accessor: 'productName', render: (val, row) => (
                  <div>
                    <strong>{val}</strong>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{row.sku} • {row.packSize}</div>
                  </div>
                )
              },
              { header: 'Depot Location', accessor: 'locationName' },
              {
                header: 'Available Stock', accessor: 'availableStock', render: (val) => (
                  <strong style={{ fontSize: '14px', color: val > 0 ? 'var(--status-success)' : 'var(--status-danger)' }}>
                    {val} units
                  </strong>
                )
              },
              { header: 'Batch No', accessor: 'batchNo' },
              { header: 'Expiry Date', accessor: 'expDate' },
              { header: 'Status', accessor: 'status', render: (val) => <StatusBadge status={val} /> }
            ]}
          />
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: INVOICE RECORDS */}
      {/* ========================================================================= */}
      {currentTab === 'sales_history' && (
        <DataTable
          title={isOperator ? `Recent Counter Invoices (${locations.find(l => l.id === selectedLocation)?.name || assignedDepotName || 'Assigned Depot'})` : "Recent Counter Invoices from Laravel PostgreSQL DB"}
          data={operatorInvoices}
          columns={[
            { header: 'Invoice No', accessor: 'id', render: (val) => <strong>{val}</strong> },
            {
              header: 'Customer & Vehicle', accessor: 'customerName', render: (val, row) => (
                <div>
                  <strong>{val}</strong>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{row.vehicleNo} • {row.customerPhone}</div>
                </div>
              )
            },
            { header: 'Depot Location', accessor: 'location' },
            { header: 'Date & Time', accessor: 'date' },
            { header: 'Grand Total', accessor: 'grandTotal', render: (val) => <strong style={{ color: 'var(--brand-navy-primary)' }}>₹ {val?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong> },
            {
              header: 'SMS Status', accessor: 'smsSent', render: () => (
                <span style={{ color: 'var(--status-success-text)', fontSize: '11px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <CheckCircle2 size={13} /> SMS Sent
                </span>
              )
            },
            {
              header: 'Actions', accessor: 'id', render: (_, row) => (
                <div style={{ display: 'flex', gap: '6px' }}>
                  <Button
                    size="sm"
                    variant="primary"
                    icon={WhatsAppIcon}
                    onClick={() => setActiveInvoiceForModal(row)}
                    style={{ backgroundColor: '#25D366', borderColor: '#25D366', color: '#FFFFFF' }}
                    title="View & Share via WhatsApp"
                  >
                    WhatsApp
                  </Button>
                  <Button size="sm" variant="secondary" icon={Printer} onClick={() => setActiveInvoiceForModal(row)}>
                    Print
                  </Button>
                </div>
              )
            }
          ]}
        />
      )}

      {/* ========================================================================= */}
      {/* TAB 4: SHIFT SUMMARY */}
      {/* ========================================================================= */}
      {currentTab === 'shift_summary' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          {/* Period Filter Bar: Today | Weekly | Monthly | Custom */}
          <div className="ub-card" style={{ padding: '14px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              {[
                { id: 'today', label: 'Today' },
                { id: 'weekly', label: 'Weekly (7D)' },
                { id: 'monthly', label: 'Monthly' },
                { id: 'custom', label: 'Custom' }
              ].map(f => {
                const active = shiftFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setShiftFilter(f.id)}
                    style={{
                      padding: '7px 14px',
                      borderRadius: '8px',
                      border: active ? '1.5px solid var(--text-link)' : '1px solid var(--border-medium)',
                      backgroundColor: active ? 'rgba(0, 143, 224, 0.14)' : 'var(--bg-surface)',
                      color: active ? 'var(--text-link)' : 'var(--text-secondary)',
                      fontWeight: active ? 800 : 600,
                      fontSize: '12px',
                      cursor: 'pointer'
                    }}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>

            {shiftFilter === 'custom' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <label style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600 }}>From:</label>
                <input
                  type="date"
                  value={shiftCustomFrom}
                  onChange={e => setShiftCustomFrom(e.target.value)}
                  style={{
                    padding: '6px 10px',
                    borderRadius: '6px',
                    border: '1px solid var(--border-medium)',
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                    fontSize: '12px',
                    colorScheme: document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark'
                  }}
                />
                <label style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600 }}>To:</label>
                <input
                  type="date"
                  value={shiftCustomTo}
                  onChange={e => setShiftCustomTo(e.target.value)}
                  style={{
                    padding: '6px 10px',
                    borderRadius: '6px',
                    border: '1px solid var(--border-medium)',
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                    fontSize: '12px',
                    colorScheme: document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark'
                  }}
                />
              </div>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 'var(--space-4)' }}>
            <KPICard
              title="Shift Total Invoices"
              value={`${shiftInvoicesCount} Bills`}
              icon={ShoppingCart}
              color="blue"
              change="+ Live DB"
              changeType="positive"
            />
            <KPICard
              title="Shift Total Revenue"
              value={`₹ ${shiftRevenue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`}
              icon={DollarSign}
              color="gold"
              change="Verified Sales"
              changeType="positive"
            />
            <KPICard
              title="GST Tax Collected"
              value={`₹ ${shiftTaxCollected.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`}
              icon={FileText}
              color="cyan"
              change="CGST + SGST"
              changeType="neutral"
            />
            <KPICard
              title="Digital UPI Collection"
              value={`₹ ${upiTotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`}
              icon={CreditCard}
              color="blue"
              change="QR Direct"
              changeType="positive"
            />
          </div>

          <div className="ub-card" style={{ padding: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
              <h3 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--brand-navy-primary)', margin: 0 }}>
                Shift Details & Operator Ledger
              </h3>
              <Button
                variant="primary"
                size="sm"
                icon={CheckCircle2}
                onClick={() => setIsReconcileModalOpen(true)}
              >
                End Shift & Reconcile (Today)
              </Button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', fontSize: '13px' }}>
              <div style={{ padding: '10px 14px', backgroundColor: 'var(--bg-app)', borderRadius: '6px' }}>
                <span style={{ color: 'var(--text-muted)', fontSize: '11px', display: 'block' }}>Active Operator</span>
                <strong>{currentOperatorName}</strong>
              </div>
              <div style={{ padding: '10px 14px', backgroundColor: 'var(--bg-app)', borderRadius: '6px' }}>
                <span style={{ color: 'var(--text-muted)', fontSize: '11px', display: 'block' }}>Current Depot</span>
                <strong>{locations.find(l => l.id === selectedLocation)?.name || 'Central Plant Depot'}</strong>
              </div>
              <div style={{ padding: '10px 14px', backgroundColor: 'var(--bg-app)', borderRadius: '6px' }}>
                <span style={{ color: 'var(--text-muted)', fontSize: '11px', display: 'block' }}>Cash Collections</span>
                <strong>₹ {cashTotal.toLocaleString('en-IN')}</strong>
              </div>
              <div style={{ padding: '10px 14px', backgroundColor: 'var(--bg-app)', borderRadius: '6px' }}>
                <span style={{ color: 'var(--text-muted)', fontSize: '11px', display: 'block' }}>UPI QR Collections</span>
                <strong>₹ {upiTotal.toLocaleString('en-IN')}</strong>
              </div>
              <div style={{ padding: '10px 14px', backgroundColor: 'var(--bg-app)', borderRadius: '6px' }}>
                <span style={{ color: 'var(--text-muted)', fontSize: '11px', display: 'block' }}>Bank Transfer</span>
                <strong>₹ {bankTotal.toLocaleString('en-IN')}</strong>
              </div>
              <div style={{ padding: '10px 14px', backgroundColor: 'var(--bg-app)', borderRadius: '6px' }}>
                <span style={{ color: 'var(--text-muted)', fontSize: '11px', display: 'block' }}>Revolving Credit</span>
                <strong>₹ {creditTotal.toLocaleString('en-IN')}</strong>
              </div>
            </div>
          </div>

          {/* Saved Shift Reconciliations History */}
          {reconciliations.length > 0 && (() => {
            const REC_PAGE_SIZE = 5;
            const recTotalPages = Math.max(1, Math.ceil(reconciliations.length / REC_PAGE_SIZE));
            const safeRecPage = Math.min(recPage, recTotalPages);
            const recSlice = reconciliations.slice((safeRecPage - 1) * REC_PAGE_SIZE, safeRecPage * REC_PAGE_SIZE);
            return (
              <div className="ub-card" style={{ padding: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                  <h3 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--brand-navy-primary)', margin: 0 }}>
                    Saved Shift Reconciliations ({reconciliations.length})
                  </h3>
                  {reconciliations.length > REC_PAGE_SIZE && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px' }}>
                      <Button
                        size="xs"
                        variant="secondary"
                        disabled={safeRecPage === 1}
                        onClick={() => setRecPage(p => Math.max(1, p - 1))}
                      >
                        Prev
                      </Button>
                      <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
                        Page {safeRecPage} of {recTotalPages}
                      </span>
                      <Button
                        size="xs"
                        variant="secondary"
                        disabled={safeRecPage === recTotalPages}
                        onClick={() => setRecPage(p => Math.min(recTotalPages, p + 1))}
                      >
                        Next
                      </Button>
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {recSlice.map(rec => (
                    <div
                      key={rec.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '10px',
                        padding: '10px 14px',
                        backgroundColor: 'var(--bg-app)',
                        borderRadius: '8px',
                        border: '1px solid var(--border-light)',
                        fontSize: '12px'
                      }}
                    >
                      <div>
                        <strong style={{ color: 'var(--text-link)' }}>{rec.reconcile_code}</strong>
                        <span style={{ color: 'var(--text-muted)', marginLeft: '8px' }}>
                          {rec.reconcile_date} • {rec.operator_name} • {rec.bills_count} Bills
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <span style={{ color: 'var(--text-secondary)' }}>
                          Cash ₹{Number(rec.cash_amount || 0).toLocaleString('en-IN')} | UPI ₹{Number(rec.upi_amount || 0).toLocaleString('en-IN')} | Bank ₹{Number(rec.bank_amount || 0).toLocaleString('en-IN')} | Credit ₹{Number(rec.credit_amount || 0).toLocaleString('en-IN')}
                        </span>
                        <strong style={{ fontSize: '13px' }}>
                          ₹{Number(rec.total_revenue || 0).toLocaleString('en-IN')}
                        </strong>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          <Modal
            isOpen={isReconcileModalOpen}
            onClose={() => setIsReconcileModalOpen(false)}
            title="End Shift & Daily Reconciliation"
            subtitle={`Current Date Only (${new Date().toLocaleDateString('en-IN', { dateStyle: 'medium' })})`}
            maxWidth="480px"
            icon={CheckCircle2}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ padding: '12px 14px', borderRadius: '8px', backgroundColor: 'var(--bg-app)', border: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)', fontSize: '13px' }}>Today's Invoices</span>
                <strong>{todayBillsCount} Bills</strong>
              </div>
              <div style={{ padding: '12px 14px', borderRadius: '8px', backgroundColor: 'var(--bg-app)', border: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)', fontSize: '13px' }}>Today's Total Revenue</span>
                <strong style={{ color: 'var(--text-link)' }}>₹ {todayRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '12px' }}>
                <div style={{ padding: '10px', borderRadius: '8px', backgroundColor: 'var(--bg-app)' }}>
                  <div style={{ color: 'var(--text-muted)' }}>Cash Handover</div>
                  <strong>₹ {todayCashTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                </div>
                <div style={{ padding: '10px', borderRadius: '8px', backgroundColor: 'var(--bg-app)' }}>
                  <div style={{ color: 'var(--text-muted)' }}>UPI / QR</div>
                  <strong>₹ {todayUpiTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                </div>
                <div style={{ padding: '10px', borderRadius: '8px', backgroundColor: 'var(--bg-app)' }}>
                  <div style={{ color: 'var(--text-muted)' }}>Bank Transfer</div>
                  <strong>₹ {todayBankTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                </div>
                <div style={{ padding: '10px', borderRadius: '8px', backgroundColor: 'var(--bg-app)' }}>
                  <div style={{ color: 'var(--text-muted)' }}>Revolving Credit</div>
                  <strong>₹ {todayCreditTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '8px' }}>
                <Button variant="secondary" onClick={() => setIsReconcileModalOpen(false)}>
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  icon={CheckCircle2}
                  disabled={isSavingReconcile}
                  onClick={async () => {
                    try {
                      setIsSavingReconcile(true);
                      const depotObj = locations.find(l => l.id === selectedLocation);
                      const saved = await SalesAPI.createReconciliation({
                        reconcile_date: todayIso,
                        location_id: selectedLocation || null,
                        location_name: depotObj?.name || 'Central Plant Depot',
                        operator_name: currentOperatorName,
                        bills_count: todayBillsCount,
                        total_revenue: todayRevenue,
                        cash_amount: todayCashTotal,
                        upi_amount: todayUpiTotal,
                        bank_amount: todayBankTotal,
                        credit_amount: todayCreditTotal
                      });
                      setReconciliations(prev =>
                        prev.some(r => r.id === saved.id)
                          ? prev.map(r => (r.id === saved.id ? saved : r))
                          : [saved, ...prev]
                      );
                      setIsReconcileModalOpen(false);
                      toast.success(`Shift reconciled & saved (${saved.reconcile_code}).`);
                    } catch (err) {
                      toast.error(err.message || 'Failed to save shift reconciliation.');
                    } finally {
                      setIsSavingReconcile(false);
                    }
                  }}
                >
                  {isSavingReconcile ? 'Saving...' : 'Confirm & Settle Shift'}
                </Button>
              </div>
            </div>
          </Modal>
        </div>
      )}

      {/* Approved B2B Distributor Orders Modal */}
      <Modal
        isOpen={isB2BModalOpen}
        onClose={() => setIsB2BModalOpen(false)}
        title="Approved Distributor Requisitions (Ready for Billing)"
        subtitle="Select an admin-approved B2B order to load items and generate an official GST Tax Invoice."
        maxWidth="840px"
        icon={Package}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {approvedOrders.length === 0 ? (
            <div style={{ padding: '40px 20px', textAlign: 'center', backgroundColor: 'var(--bg-app)', borderRadius: '8px' }}>
              <Package size={42} style={{ color: 'var(--text-muted)', margin: '0 auto 12px auto' }} />
              <h4 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--brand-navy-primary)', marginBottom: '6px' }}>
                No Approved Orders Awaiting Billing
              </h4>
              <p style={{ fontSize: '13px', color: 'var(--text-secondary)', maxWidth: '440px', margin: '0 auto' }}>
                When distributors place purchase orders from their portal and Admin approves them, they will appear here ready to convert to an invoice and deduct depot stock.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {approvedOrders.map((order) => {
                const totalAmt = parseFloat(order.totalAmount || 0);
                const availCredit = parseFloat(order.availableCredit || 0);
                const hasSufficientCredit = availCredit >= totalAmt;

                return (
                  <div
                    key={order.id}
                    style={{
                      border: '1.5px solid var(--border-medium)',
                      borderRadius: '8px',
                      padding: '16px',
                      backgroundColor: 'var(--bg-surface)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px',
                      transition: 'border-color 0.2s ease'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                          <strong style={{ fontSize: '15px', color: 'var(--brand-navy-primary)' }}>
                            {order.orderNumber}
                          </strong>
                          <span style={{
                            padding: '2px 8px',
                            borderRadius: '4px',
                            fontSize: '11px',
                            fontWeight: 700,
                            backgroundColor: 'rgba(16, 185, 129, 0.12)',
                            color: '#059669'
                          }}>
                            {order.status || 'APPROVED'}
                          </span>
                        </div>
                        <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                          {order.distributorCompany}
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                          Contact: {order.distributorName} ({order.distributorPhone}) • Date: {order.orderDate ? new Date(order.orderDate).toLocaleDateString('en-IN') : 'Recent'}
                        </div>
                      </div>

                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>
                          Order Total
                        </div>
                        <strong style={{ fontSize: '18px', color: 'var(--brand-blue)' }}>
                          ₹ {totalAmt.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </strong>
                        <div style={{ fontSize: '11px', color: hasSufficientCredit ? '#059669' : '#EF4444', fontWeight: 600, marginTop: '2px' }}>
                          Credit Avail: ₹ {availCredit.toLocaleString('en-IN')}
                        </div>
                      </div>
                    </div>

                    {/* Items table preview */}
                    <div style={{ backgroundColor: 'var(--bg-app)', borderRadius: '6px', padding: '8px 12px' }}>
                      <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '6px' }}>
                        Requested Requisition Items ({(order.items || []).length}):
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px' }}>
                        {(order.items || []).map((it, idx) => (
                          <div key={idx} style={{ fontSize: '12px', display: 'flex', justifyContent: 'space-between', borderBottom: '1px dashed var(--border-medium)', paddingBottom: '4px' }}>
                            <span style={{ color: 'var(--text-primary)' }}>
                              <strong>{it.quantity}x</strong> {it.productName} ({it.packSize})
                            </span>
                            <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>
                              @ ₹{parseFloat(it.unitPrice || 0).toLocaleString('en-IN')}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {order.deliveryAddress && (
                      <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                        <strong>Dispatch Address:</strong> {order.deliveryAddress}
                      </div>
                    )}

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', paddingTop: '6px', borderTop: '1px solid var(--border-light)' }}>
                      <Button
                        size="sm"
                        variant="primary"
                        icon={ShoppingCart}
                        onClick={() => handleLoadDistributorOrder(order)}
                      >
                        Convert to Bill & Dispense
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Modal>

      {/* Printable Invoice Modal */}
      <InvoiceModal
        isOpen={Boolean(activeInvoiceForModal)}
        onClose={() => setActiveInvoiceForModal(null)}
        invoice={activeInvoiceForModal}
      />
    </div>
  );
};
