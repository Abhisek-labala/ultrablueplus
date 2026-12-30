import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Colors } from '../../theme/colors';
import { useTheme } from '../../context/ThemeContext';
import { OperatorAPI, ProductAPI, PromotionAPI, DistributorAPI, Product, Promotion, DistributorOrder } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { InvoiceReceiptData } from '../../utils/receiptGenerator';
import { InvoiceModal } from '../../components/InvoiceModal';

interface CartItem {
  product: Product;
  sku: string;
  batchNo?: string;
  name: string;
  packSize: string;
  qty: number;
  unitPrice: number;
  unitPriceText?: string;
  gstRate: number;
  isGstInclusive: boolean;
  availableStock: number;
}

type PaymentMode = 'UPI' | 'Cash' | 'Bank Transfer' | 'Credit';

const PAYMENT_MODES: Array<{ value: PaymentMode; label: string; icon: keyof typeof Ionicons.glyphMap }> = [
  { value: 'UPI', label: 'UPI / QR', icon: 'qr-code-outline' },
  { value: 'Cash', label: 'Direct Cash', icon: 'cash-outline' },
  { value: 'Bank Transfer', label: 'Bank Transfer', icon: 'business-outline' },
  { value: 'Credit', label: 'Revolving Credit', icon: 'card-outline' },
];

export const PosBillingScreen = () => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const isSmallPhone = width < 360;
  const numCols = width >= 600 ? 3 : 2;
  const cardWidth = numCols === 3 ? '31.5%' : '48.2%';

  // Data states
  const [locations, setLocations] = useState<any[]>([]);
  const [selectedLocationId, setSelectedLocationId] = useState<string>('');
  const [products, setProducts] = useState<Product[]>([]);
  const [inventory, setInventory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Search
  const [searchQuery, setSearchQuery] = useState('');

  // Customer, Transporter & Shipping fields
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
  const [gstSearchResult, setGstSearchResult] = useState<any>(null);
  const [gstSearchError, setGstSearchError] = useState('');
  const [isShippingGstSearching, setIsShippingGstSearching] = useState(false);
  const [shippingGstSearchResult, setShippingGstSearchResult] = useState<any>(null);
  const [shippingGstSearchError, setShippingGstSearchError] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMode>('UPI');
  const [paymentRef, setPaymentRef] = useState('');
  const [cashTendered, setCashTendered] = useState('');

  // Cart & Discount
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [discountType, setDiscountType] = useState<'none' | 'percent' | 'amount' | 'coupon'>('none');
  const [discountValue, setDiscountValue] = useState('');
  const [availableCoupons, setAvailableCoupons] = useState<Promotion[]>([]);
  const [appliedCoupon, setAppliedCoupon] = useState<Promotion | null>(null);
  const [couponCodeInput, setCouponCodeInput] = useState('');
  const [couponError, setCouponError] = useState('');

  // Approved B2B Distributor Orders
  const [approvedOrders, setApprovedOrders] = useState<DistributorOrder[]>([]);
  const [selectedB2BOrder, setSelectedB2BOrder] = useState<DistributorOrder | null>(null);
  const [isB2BModalOpen, setIsB2BModalOpen] = useState(false);

  // Invoice Success Modal
  const [generatedInvoice, setGeneratedInvoice] = useState<InvoiceReceiptData | null>(null);
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [locs, prods, inv, promos, b2bApproved] = await Promise.all([
        OperatorAPI.getLocations().catch(() => []),
        ProductAPI.getAll().catch(() => []),
        OperatorAPI.getInventory().catch(() => []),
        PromotionAPI.getAll().catch(() => []),
        DistributorAPI.getApprovedOrders().catch(() => []),
      ]);

      setLocations(locs);
      setProducts((prods || []).filter((p: Product) => p.isActive !== false));
      setInventory(inv);
      setAvailableCoupons(Array.isArray(promos) ? promos : []);
      setApprovedOrders(Array.isArray(b2bApproved) ? b2bApproved : []);

      if (locs.length > 0) {
        const assignedName = user?.organization || '';
        const matchingLoc = locs.find(
          (l: any) =>
            l.name?.toLowerCase().includes(assignedName.toLowerCase()) ||
            assignedName.toLowerCase().includes(l.name?.toLowerCase() || '')
        );
        setSelectedLocationId(matchingLoc ? matchingLoc.id : locs[0].id);
      }
    } catch (err) {
      console.warn('POS load error:', err);
    } finally {
      setLoading(false);
    }
  };

  const getStockForSku = (sku: string): number => {
    const locMatches = inventory.filter(
      (i: any) =>
        (i.location_id === selectedLocationId || i.locationId === selectedLocationId) &&
        i.sku === sku
    );
    if (locMatches.length > 0) {
      return locMatches.reduce(
        (sum: number, item: any) =>
          sum +
          (parseFloat(
            String(
              item.available_stock ??
                item.availableStock ??
                item.stock_units ??
                item.stock_litres ??
                0
            )
          ) || 0),
        0
      );
    }
    const fallback = inventory.find((i: any) => i.sku === sku);
    if (fallback) {
      return (
        parseFloat(
          String(
            fallback.available_stock ??
              fallback.availableStock ??
              fallback.stock_units ??
              fallback.stock_litres ??
              0
          )
        ) || 0
      );
    }
    return 0;
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return products;

    return products
      .map((p) => {
        const productMatches =
          p.name?.toLowerCase().includes(q) ||
          p.category?.toLowerCase().includes(q) ||
          p.capacity?.toLowerCase().includes(q);

        if (productMatches) return p;

        const matchingVariants = (p.packVariants || []).filter(
          (v) =>
            v.sku?.toLowerCase().includes(q) ||
            v.size?.toLowerCase().includes(q)
        );
        if (matchingVariants.length > 0) {
          return { ...p, packVariants: matchingVariants };
        }
        return null;
      })
      .filter(Boolean) as Product[];
  }, [products, searchQuery]);

  const handleLoadB2BOrder = (order: DistributorOrder) => {
    Haptics.selectionAsync();
    setSelectedB2BOrder(order);
    setCustomerName(order.distributor_company || order.distributor_name || '');
    setCustomerPhone(order.distributor_phone || '');
    setCustomerVehicleNo('');
    setCustomerGstin(order.distributor_gstin || '');
    setCustomerAddress(order.distributor_address || '');
    setShippingGstin(order.distributor_gstin || '');
    setShippingName(order.distributor_company || order.distributor_name || '');
    setShippingPhone(order.distributor_phone || '');
    setShippingAddress(order.distributor_address || '');
    setSameAsBillingDetails(Boolean(order.distributor_address));
    setGstSearchResult(null);
    setGstSearchError('');
    setShippingGstSearchResult(null);
    setShippingGstSearchError('');
    setTransporterName('');
    setVehicleNo('');
    setDriverNumber('');
    setPaymentMethod('Credit');
    setPaymentRef('');

    const loadedCart: CartItem[] = (order.items || []).map((it: any) => {
      const sku = it.sku || `SKU-${it.product_name}`;
      const stock = getStockForSku(sku);
      return {
        product: {
          id: it.product_id || sku,
          name: it.product_name,
          category: 'DEF',
          mrp: parseFloat(String(it.unit_price || 0)) || 0,
          distributorPrice: parseFloat(String(it.unit_price || 0)) || 0,
          gstRate: 18,
          isGstInclusive: true,
        },
        sku,
        name: `${it.product_name}${it.pack_size ? ` (${it.pack_size})` : ''}`,
        packSize: it.pack_size || 'Standard',
        qty: parseInt(String(it.quantity || 1), 10) || 1,
        unitPrice: parseFloat(String(it.unit_price || 0)) || 0,
        gstRate: 18,
        isGstInclusive: true,
        availableStock: stock > 0 ? stock : 999,
      };
    });

    setCartItems(loadedCart);
    setIsB2BModalOpen(false);
    Alert.alert('B2B Order Loaded', `Loaded ${order.order_number} for ${order.distributor_company || order.distributor_name}.`);
  };

  const handleClearB2BOrder = () => {
    setSelectedB2BOrder(null);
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
    setPaymentMethod('UPI');
    setPaymentRef('');
  };

  const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/i;

  useEffect(() => {
    if (!sameAsBillingDetails) return;
    setShippingGstin(customerGstin);
    setShippingName(customerName);
    setShippingPhone(customerPhone);
    setShippingAddress(customerAddress);
    setShippingGstSearchError('');
    setShippingGstSearchResult(null);
  }, [sameAsBillingDetails, customerGstin, customerName, customerPhone, customerAddress]);

  const handleGstLookup = async (gstinToQuery?: string, target: 'billing' | 'shipping' = 'billing') => {
    const isShipping = target === 'shipping';
    const rawGstin = String(gstinToQuery ?? (isShipping ? shippingGstin : customerGstin) ?? '').trim().toUpperCase();
    const setSearching = isShipping ? setIsShippingGstSearching : setIsGstSearching;
    const setResult = isShipping ? setShippingGstSearchResult : setGstSearchResult;
    const setError = isShipping ? setShippingGstSearchError : setGstSearchError;

    if (!rawGstin || rawGstin.length !== 15 || !GSTIN_REGEX.test(rawGstin)) {
      const msg = 'GSTIN must be 15 valid characters (e.g. 21AABCU9603R1ZM).';
      setError(msg);
      setResult(null);
      return;
    }

    setError('');
    setSearching(true);
    try {
      const res = await DistributorAPI.verifyGst(rawGstin);
      if (res && res.success) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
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
        const clean10 = (() => {
          if (!autoPhoneRaw) return '';
          const digits = String(autoPhoneRaw).replace(/\D/g, '');
          return digits.length >= 10 ? digits.slice(-10) : digits;
        })();

        if (isShipping) {
          setSameAsBillingDetails(false);
          if (autoName) setShippingName(autoName);
          if (clean10) setShippingPhone(clean10);
          if (autoAddress) setShippingAddress(autoAddress);
        } else {
          if (autoName) setCustomerName(autoName);
          if (clean10) setCustomerPhone(clean10);
          if (autoAddress) setCustomerAddress(autoAddress);
        }
      } else {
        setResult(null);
        setError(res?.message || 'GST verification failed.');
      }
    } catch (err: any) {
      setResult(null);
      const msg = err.response?.data?.message || err.message || 'GST verification failed.';
      setError(msg);
    } finally {
      setSearching(false);
    }
  };

  const getBatchForSku = (sku: string): string => {
    const locMatch = inventory.find(
      (i: any) =>
        (i.location_id === selectedLocationId || i.locationId === selectedLocationId) &&
        i.sku === sku &&
        i.batch_number
    );
    if (locMatch?.batch_number) return locMatch.batch_number;
    const fallback = inventory.find((i: any) => i.sku === sku && i.batch_number);
    return fallback?.batch_number || '';
  };

  const handleAddToCart = (product: Product, sku: string, size: string, price: number, gstRate: number, isGstInclusive: boolean) => {
    Haptics.selectionAsync();
    const stock = getStockForSku(sku);

    if (stock <= 0) {
      Alert.alert(
        'Out of Stock',
        `${product.name} (${size}) is currently out of stock at this location.`
      );
      return;
    }

    setCartItems((prev) => {
      const existing = prev.find((i) => i.sku === sku);
      if (existing) {
        if (existing.qty + 1 > stock) {
          Alert.alert('Stock Limit Reached', `Only ${stock} units available in stock.`);
          return prev;
        }
        return prev.map((i) => (i.sku === sku ? { ...i, qty: i.qty + 1 } : i));
      }
      return [
        ...prev,
        {
          product,
          sku,
          batchNo: getBatchForSku(sku),
          name: `${product.name} (${size})`,
          packSize: size,
          qty: 1,
          unitPrice: price,
          gstRate,
          isGstInclusive,
          availableStock: stock,
        },
      ];
    });
  };

  const handleUpdateQty = (sku: string, delta: number) => {
    Haptics.selectionAsync();
    setCartItems((prev) =>
      prev
        .map((item) => {
          if (item.sku === sku) {
            const next = item.qty + delta;
            if (next > item.availableStock) {
              Alert.alert(
                'Stock Limit',
                `Cannot bill more than physical depot stock (${item.availableStock}).`
              );
              return item;
            }
            return { ...item, qty: next };
          }
          return item;
        })
        .filter((item) => item.qty > 0)
    );
  };

  const handleRemoveItem = (sku: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setCartItems((prev) => prev.filter((i) => i.sku !== sku));
  };

  const handleUpdateUnitPrice = (sku: string, rawVal: string) => {
    const cleaned = rawVal.replace(/[^0-9.]/g, '');
    setCartItems((prev) =>
      prev.map((item) => {
        if (item.sku !== sku) return item;
        if (cleaned === '') {
          return { ...item, unitPrice: 0, unitPriceText: '' };
        }
        const parsed = parseFloat(cleaned);
        if (isNaN(parsed) || parsed < 0) return item;
        return { ...item, unitPrice: parsed, unitPriceText: cleaned };
      })
    );
  };

  const handleApplyCoupon = (codeToApply?: string) => {
    const code = (codeToApply ?? couponCodeInput).trim().toUpperCase();
    if (!code) {
      setCouponError('Please enter a coupon code.');
      return;
    }
    const found = availableCoupons.find(
      (p) => (p.promo_code || '').trim().toUpperCase() === code
    );
    if (!found) {
      setCouponError(`Coupon "${code}" is invalid or expired.`);
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setAppliedCoupon(found);
    setDiscountType('coupon');
    setCouponCodeInput('');
    setCouponError('');
  };

  const handleClearCoupon = () => {
    setAppliedCoupon(null);
    setCouponCodeInput('');
    setCouponError('');
    setDiscountType('none');
  };

  // Billing Totals, Discount & GST Round-Off (matching web SalesOperatorTerminal)
  const subtotal = cartItems.reduce((acc, i) => acc + i.unitPrice * i.qty, 0);
  const totalQty = cartItems.reduce((acc, i) => acc + i.qty, 0);

  let calculatedDiscount = 0;
  if (discountType === 'percent') {
    const pct = Math.max(0, Math.min(100, parseFloat(discountValue) || 0));
    calculatedDiscount = (subtotal * pct) / 100;
  } else if (discountType === 'amount') {
    const amt = Math.max(0, parseFloat(discountValue) || 0);
    calculatedDiscount = Math.min(subtotal, amt);
  } else if (discountType === 'coupon' && appliedCoupon) {
    const text = appliedCoupon.discount_percent || '';
    const matchPct = text.match(/(\d+(\.\d+)?)\s*%/);
    const matchAmt = text.match(/₹\s*(\d+(\.\d+)?)/);
    if (matchPct) {
      const pct = parseFloat(matchPct[1]);
      calculatedDiscount = (subtotal * pct) / 100;
    } else if (matchAmt) {
      const amt = parseFloat(matchAmt[1]);
      calculatedDiscount = Math.min(subtotal, amt);
    } else {
      calculatedDiscount = (subtotal * 10) / 100;
    }
  }
  calculatedDiscount = Math.round(calculatedDiscount * 100) / 100;

  const discountRatio = subtotal > 0 ? calculatedDiscount / subtotal : 0;
  let totalTaxable = 0;
  let totalCgst = 0;
  let totalSgst = 0;
  let calculatedGrandTotal = 0;

  cartItems.forEach((item) => {
    const rawLine = item.unitPrice * item.qty;
    const lineNet = Math.max(0, rawLine - rawLine * discountRatio);
    const rate = item.gstRate || 18;
    const isIncl = item.isGstInclusive !== false;

    if (isIncl) {
      const lineTaxable = lineNet / (1 + rate / 100);
      const lineTax = lineNet - lineTaxable;
      totalTaxable += lineTaxable;
      totalCgst += lineTax / 2;
      totalSgst += lineTax / 2;
      calculatedGrandTotal += lineNet;
    } else {
      const lineTax = lineNet * (rate / 100);
      totalTaxable += lineNet;
      totalCgst += lineTax / 2;
      totalSgst += lineTax / 2;
      calculatedGrandTotal += lineNet + lineTax;
    }
  });

  const taxable = Math.round(totalTaxable * 100) / 100;
  const cgst = Math.round(totalCgst * 100) / 100;
  const sgst = Math.round(totalSgst * 100) / 100;
  const unroundedGrandTotal = Math.round(calculatedGrandTotal * 100) / 100;

  // Standard GST Rounding Off (Section 170 of CGST Act 2017)
  const grandTotal = Math.round(unroundedGrandTotal);
  const roundOff = Math.round((grandTotal - unroundedGrandTotal) * 100) / 100;

  const changeReturn =
    paymentMethod === 'Cash' && parseFloat(cashTendered) > grandTotal
      ? parseFloat(cashTendered) - grandTotal
      : 0;

  const handleGenerateInvoice = async () => {
    if (cartItems.length === 0) {
      Alert.alert('Empty Cart', 'Tap a product above to add it to the bill.');
      return;
    }

    const validateOptionalMobile = (raw: string, label: string): { ok: boolean; normalized: string } => {
      const trimmed = raw.trim();
      if (!trimmed) return { ok: true, normalized: '' };
      const cleanDigits = trimmed.replace(/\D/g, '');
      const normalized10 =
        cleanDigits.length === 12 && cleanDigits.startsWith('91')
          ? cleanDigits.slice(2)
          : cleanDigits;

      if (!/^[6-9]\d{9}$/.test(normalized10)) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        Alert.alert(
          `Invalid ${label}`,
          `Please enter a valid 10-digit ${label.toLowerCase()} starting with 6-9, or leave it blank.`
        );
        return { ok: false, normalized: '' };
      }
      return { ok: true, normalized: `+91${normalized10}` };
    };

    const customerPhoneCheck = validateOptionalMobile(customerPhone, 'Customer Mobile');
    if (!customerPhoneCheck.ok) return;
    const driverPhoneCheck = validateOptionalMobile(driverNumber, 'Driver Number');
    if (!driverPhoneCheck.ok) return;
    const shippingPhoneCheck = validateOptionalMobile(shippingPhone, 'Shipping Phone');
    if (!shippingPhoneCheck.ok) return;

    const finalPhone = customerPhoneCheck.normalized;

    const trimmedGstin = customerGstin.trim().toUpperCase();
    if (trimmedGstin.length > 0 && !GSTIN_REGEX.test(trimmedGstin)) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert(
        'Invalid GSTIN',
        'Please enter a valid 15-character GSTIN (e.g. 21AABCU9603R1ZM), or leave it blank.'
      );
      return;
    }

    const trimmedShippingGstin = shippingGstin.trim().toUpperCase();
    if (trimmedShippingGstin.length > 0 && !GSTIN_REGEX.test(trimmedShippingGstin)) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert(
        'Invalid Shipping GSTIN',
        'Please enter a valid 15-character Shipping GSTIN (e.g. 21AABCU9603R1ZM), or leave it blank.'
      );
      return;
    }

    if (paymentMethod === 'Bank Transfer' && !paymentRef.trim()) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('UTR Required', 'Please enter the Bank UTR / IMPS Reference Number.');
      return;
    }

    if (!selectedLocationId) {
      Alert.alert('Station Missing', 'Please select a dispensing depot.');
      return;
    }

    const isCredit = paymentMethod === 'Credit';
    const effectivePaymentMethod = isCredit ? 'Revolving Credit (30 Days)' : paymentMethod;

    setSubmitting(true);
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      const payload = {
        customer_name: customerName.trim() || 'Counter Customer',
        customer_phone: finalPhone,
        customer_vehicle_number: customerVehicleNo.trim()
          ? customerVehicleNo.trim().toUpperCase().replace(/\s+/g, '-')
          : null,
        customer_gstin: trimmedGstin || null,
        customer_address: customerAddress.trim() || null,
        shipping_name: shippingName.trim() || null,
        shipping_gstin: trimmedShippingGstin || null,
        shipping_phone: shippingPhoneCheck.normalized || null,
        shipping_address: shippingAddress.trim() || null,
        transporter_name: transporterName.trim() || null,
        vehicle_number: vehicleNo.trim()
          ? vehicleNo.trim().toUpperCase().replace(/\s+/g, '-')
          : null,
        driver_number: driverPhoneCheck.normalized || null,
        location_id: selectedLocationId,
        operator_name: user?.name || 'Sales Operator',
        payment_method: effectivePaymentMethod,
        payment_ref:
          paymentMethod === 'Cash' || isCredit ? undefined : paymentRef.trim() || undefined,
        discount_amount: calculatedDiscount,
        discount_type: discountType,
        coupon_code: appliedCoupon?.promo_code || null,
        payment_mode: isCredit ? 'FULL_CREDIT' : 'FULL_PAID',
        paid_amount: isCredit ? 0 : grandTotal,
        credit_amount: isCredit ? grandTotal : 0,
        distributor_id: (selectedB2BOrder as any)?.distributor_id || null,
        distributor_order_id: selectedB2BOrder?.id || null,
        items: cartItems.map((item) => ({
          sku: item.sku,
          product_name: item.name,
          qty: item.qty,
          unit_price: item.unitPrice,
        })),
      };

      const result = await OperatorAPI.createInvoice(payload as any);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      const invNo =
        result.invoice_number ||
        result.data?.invoice_number ||
        `INV-${Date.now().toString().slice(-6)}`;
      const depotName =
        locations.find((l) => l.id === selectedLocationId)?.name || 'Central Plant Depot';

      const receiptData: InvoiceReceiptData = {
        invoiceNumber: invNo,
        date: new Date().toLocaleString('en-IN', {
          timeZone: 'Asia/Kolkata',
          dateStyle: 'medium',
          timeStyle: 'short',
        }),
        customerName: payload.customer_name,
        customerPhone: payload.customer_phone,
        customerVehicleNumber: payload.customer_vehicle_number || undefined,
        customerGstin: payload.customer_gstin || undefined,
        customerAddress: payload.customer_address || undefined,
        shippingName: payload.shipping_name || undefined,
        shippingGstin: payload.shipping_gstin || undefined,
        shippingPhone: payload.shipping_phone || undefined,
        shippingAddress: payload.shipping_address || undefined,
        transporterName: payload.transporter_name || undefined,
        vehicleNumber: payload.vehicle_number || undefined,
        driverNumber: payload.driver_number || undefined,
        operatorName: user?.name || 'Duty Operator',
        depotLocation: depotName,
        paymentMethod: effectivePaymentMethod,
        paymentStatus: isCredit ? 'CREDIT (30 DAYS)' : 'PAID (100% SETTLED)',
        discount: calculatedDiscount,
        items: cartItems.map((i) => ({
          name: i.name,
          sku: i.sku,
          batchNo: i.batchNo || getBatchForSku(i.sku),
          hsn: '31021000',
          qty: i.qty,
          unitPrice: i.unitPrice,
          total: i.qty * i.unitPrice,
        })),
        subtotal,
        taxable,
        cgst,
        sgst,
        grandTotal,
      };

      setGeneratedInvoice(receiptData);
      setIsSuccessModalOpen(true);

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
      setCustomerName('');
      setCartItems([]);
      setCashTendered('');
      setPaymentRef('');
      setDiscountType('none');
      setDiscountValue('');
      setAppliedCoupon(null);
      setCouponCodeInput('');
      setCouponError('');
      setSearchQuery('');
      if (selectedB2BOrder) {
        setSelectedB2BOrder(null);
        DistributorAPI.getApprovedOrders()
          .then((list) => setApprovedOrders(Array.isArray(list) ? list : []))
          .catch(() => {});
      }
    } catch (err: any) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      const msg = err.response?.data?.message || err.message || 'Invoice billing failed.';
      Alert.alert('Billing Error', msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading POS Terminal...</Text>
      </View>
    );
  }

  const depotName =
    locations.find((l) => l.id === selectedLocationId)?.name || 'Central Plant Depot';

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Compact Depot Status Bar */}
        <View style={[styles.depotBar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.depotLeft}>
            <Ionicons name="location-outline" size={16} color={colors.accent} />
            <Text style={[styles.depotName, { color: colors.text }]} numberOfLines={1}>
              {depotName}
            </Text>
          </View>
          <View style={styles.livePill}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>READY</Text>
          </View>
        </View>

        {/* B2B Approved Orders Banner */}
        {approvedOrders.length > 0 && (
          <TouchableOpacity
            style={[styles.b2bBanner, { backgroundColor: colors.accentLight, borderColor: colors.accent }]}
            onPress={() => setIsB2BModalOpen(true)}
            activeOpacity={0.85}
          >
            <View style={styles.b2bBannerLeft}>
              <Ionicons name="briefcase-outline" size={18} color={colors.accent} />
              <Text style={[styles.b2bBannerText, { color: colors.primary }]}>
                {approvedOrders.length} B2B Approved Order{approvedOrders.length > 1 ? 's' : ''} Ready to Bill
              </Text>
            </View>
            <Text style={[styles.b2bBannerLink, { color: colors.accent }]}>Load →</Text>
          </TouchableOpacity>
        )}

        {/* Active B2B Order Indicator */}
        {selectedB2BOrder && (
          <View style={[styles.b2bActiveBar, { backgroundColor: colors.successLight, borderColor: colors.success }]}>
            <Text style={[styles.b2bActiveText, { color: colors.success }]} numberOfLines={1}>
              Billing B2B: {selectedB2BOrder.order_number} ({selectedB2BOrder.distributor_company})
            </Text>
            <TouchableOpacity onPress={handleClearB2BOrder}>
              <Text style={[styles.b2bCancelText, { color: colors.danger }]}>Cancel</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* 2. Search & Select Products */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>1. Select Products</Text>

          <View style={[styles.searchBar, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <Ionicons name="search-outline" size={18} color={colors.textMuted} />
            <TextInput
              style={[styles.searchInput, { color: colors.text }]}
              placeholder="Search product, SKU, or pack size..."
              placeholderTextColor={Colors.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCapitalize="none"
              autoCorrect={false}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={18} color={Colors.textMuted} />
              </TouchableOpacity>
            )}
          </View>

          {filteredProducts.length === 0 ? (
            <Text style={[styles.noMatchText, { color: colors.textSecondary }]}>No products match "{searchQuery}".</Text>
          ) : (
            <View style={styles.variantGrid}>
              {filteredProducts.flatMap((p) => {
                const variants =
                  p.packVariants && p.packVariants.length > 0
                    ? p.packVariants
                    : [
                        {
                          sku: `SKU-${p.id}`,
                          size: p.capacity || 'Standard',
                          mrp: p.mrp || 65,
                          gstRate: p.gstRate || 18,
                          isGstInclusive: p.isGstInclusive !== false,
                        },
                      ];

                return variants.map((v) => {
                  const stock = getStockForSku(v.sku);
                  const isOut = stock <= 0;
                  const price = v.mrp || p.mrp || 65;
                  const gstRate = v.gstRate || p.gstRate || 18;
                  const isIncl = v.isGstInclusive ?? p.isGstInclusive ?? true;
                  const inCartQty = cartItems.find((c) => c.sku === v.sku)?.qty || 0;

                  return (
                    <TouchableOpacity
                      key={`${p.id}-${v.sku}`}
                      style={[
                        styles.variantCard,
                        { width: cardWidth, backgroundColor: colors.background, borderColor: colors.border },
                        inCartQty > 0 && { backgroundColor: colors.accentLight, borderColor: colors.accent, borderWidth: 1.5 },
                        isOut && styles.variantCardDisabled,
                      ]}
                      onPress={() =>
                        handleAddToCart(p, v.sku, v.size, price, gstRate, isIncl)
                      }
                      disabled={isOut}
                      activeOpacity={0.78}
                    >
                      <View style={styles.variantTop}>
                        <Text
                          style={[
                            styles.variantTitle,
                            { color: colors.text },
                            isOut && { color: colors.textMuted },
                          ]}
                          numberOfLines={2}
                        >
                          {p.name}
                        </Text>
                        {inCartQty > 0 && (
                          <View style={styles.qtyBadge}>
                            <Text style={styles.qtyBadgeText}>×{inCartQty}</Text>
                          </View>
                        )}
                      </View>
                      <Text style={[styles.variantSize, { color: colors.textSecondary }]} numberOfLines={1}>
                        {v.size}
                      </Text>
                      <View style={styles.variantBottom}>
                        <Text style={[styles.variantPrice, { color: colors.primary }]}>₹{Number(price).toFixed(2)}</Text>
                        <Text
                          style={[
                            styles.variantStock,
                            { color: isOut ? Colors.danger : Colors.success },
                          ]}
                        >
                          {isOut ? 'Out' : `${stock} left`}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                });
              })}
            </View>
          )}
        </View>

        {/* 3. Cart, Discount & Round-Off Breakdown */}
        {cartItems.length > 0 && (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.cartHeader}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>2. Current Bill ({totalQty})</Text>
              <TouchableOpacity onPress={() => setCartItems([])}>
                <Text style={styles.clearText}>Clear</Text>
              </TouchableOpacity>
            </View>

            {cartItems.map((item) => (
              <View key={item.sku} style={[styles.cartItem, { backgroundColor: colors.background }]}>
                <View style={styles.cartTopRow}>
                  <Text style={[styles.cartItemName, { color: colors.text }]} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <TouchableOpacity
                    onPress={() => handleRemoveItem(item.sku)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons name="trash-outline" size={17} color={colors.danger} />
                  </TouchableOpacity>
                </View>

                <View style={styles.cartBottomRow}>
                  <View style={styles.cartPriceEditRow}>
                    <Text style={[styles.cartRatePrefix, { color: colors.textSecondary }]}>₹</Text>
                    <TextInput
                      style={[
                        styles.cartPriceInput,
                        {
                          color: colors.text,
                          backgroundColor: colors.surface,
                          borderColor: colors.border,
                        },
                      ]}
                      keyboardType="decimal-pad"
                      value={item.unitPriceText !== undefined ? item.unitPriceText : String(item.unitPrice)}
                      onChangeText={(val) => handleUpdateUnitPrice(item.sku, val)}
                      onBlur={() => {
                        setCartItems((prev) =>
                          prev.map((c) =>
                            c.sku === item.sku ? { ...c, unitPriceText: undefined } : c
                          )
                        );
                      }}
                    />
                    <Text style={[styles.cartRateSuffix, { color: colors.textSecondary }]}>each</Text>
                  </View>

                  <View style={styles.stepper}>
                    <TouchableOpacity
                      style={[styles.stepBtn, { backgroundColor: colors.border }]}
                      onPress={() => handleUpdateQty(item.sku, -1)}
                    >
                      <Ionicons name="remove" size={16} color={colors.text} />
                    </TouchableOpacity>
                    <Text style={[styles.stepQty, { color: colors.text }]}>{item.qty}</Text>
                    <TouchableOpacity
                      style={[styles.stepBtn, styles.stepBtnAdd]}
                      onPress={() => handleUpdateQty(item.sku, 1)}
                    >
                      <Ionicons name="add" size={16} color="#FFFFFF" />
                    </TouchableOpacity>
                  </View>

                  <Text style={[styles.cartTotal, { color: colors.text }]}>
                    ₹{(item.qty * item.unitPrice).toFixed(2)}
                  </Text>
                </View>
              </View>
            ))}

            {/* Counter Discount & Coupon (Matching Web: None | % | Fixed ₹ | Coupon) */}
            <View style={styles.discountBlock}>
              <Text style={[styles.discountLabel, { color: colors.textSecondary }]}>Counter Discount & Coupon</Text>
              <View style={styles.discountPills}>
                {[
                  { id: 'none', label: 'None' },
                  { id: 'percent', label: 'Percent %' },
                  { id: 'amount', label: 'Fixed ₹' },
                  { id: 'coupon', label: 'Coupon' },
                ].map((opt) => {
                  const active = discountType === opt.id;
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      style={[
                        styles.discPill,
                        { backgroundColor: colors.background, borderColor: colors.border },
                        active && styles.discPillActive,
                      ]}
                      onPress={() => {
                        Haptics.selectionAsync();
                        const next = opt.id as 'none' | 'percent' | 'amount' | 'coupon';
                        setDiscountType(next);
                        setCouponError('');
                        if (next !== 'percent' && next !== 'amount') setDiscountValue('');
                        if (next !== 'coupon') setAppliedCoupon(null);
                      }}
                    >
                      <Text style={[styles.discText, { color: colors.textSecondary }, active && styles.discTextActive]}>
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {(discountType === 'percent' || discountType === 'amount') && (
                <TextInput
                  style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
                  placeholder={discountType === 'percent' ? 'Discount % (e.g. 5)' : 'Discount Amount ₹'}
                  placeholderTextColor={colors.textMuted}
                  value={discountValue}
                  onChangeText={setDiscountValue}
                  keyboardType="numeric"
                />
              )}

              {discountType === 'coupon' && (
                <View style={styles.couponBox}>
                  {appliedCoupon ? (
                    <View style={[styles.appliedCouponBar, { backgroundColor: colors.successLight, borderColor: colors.success }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.appliedCouponCode, { color: colors.success }]}>
                          Coupon {appliedCoupon.promo_code} Applied
                        </Text>
                        <Text style={[styles.appliedCouponSub, { color: colors.textSecondary }]}>
                          {appliedCoupon.discount_percent || appliedCoupon.title}
                        </Text>
                      </View>
                      <TouchableOpacity onPress={handleClearCoupon}>
                        <Ionicons name="close-circle" size={20} color={colors.danger} />
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <>
                      <View style={styles.couponInputRow}>
                        <TextInput
                          style={[styles.input, { flex: 1, backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
                          placeholder="Enter coupon code"
                          placeholderTextColor={colors.textMuted}
                          value={couponCodeInput}
                          onChangeText={(t) => {
                            setCouponCodeInput(t.toUpperCase());
                            setCouponError('');
                          }}
                          autoCapitalize="characters"
                        />
                        <TouchableOpacity
                          style={styles.applyCouponBtn}
                          onPress={() => handleApplyCoupon()}
                        >
                          <Text style={styles.applyCouponText}>Apply</Text>
                        </TouchableOpacity>
                      </View>
                      {!!couponError && (
                        <Text style={[styles.couponErrText, { color: colors.danger }]}>{couponError}</Text>
                      )}
                      {availableCoupons.filter((c) => c.promo_code).length > 0 && (
                        <ScrollView
                          horizontal
                          showsHorizontalScrollIndicator={false}
                          contentContainerStyle={styles.couponChipsRow}
                        >
                          {availableCoupons
                            .filter((c) => c.promo_code)
                            .map((c) => (
                              <TouchableOpacity
                                key={String(c.id)}
                                style={[styles.couponChip, { backgroundColor: colors.accentLight }]}
                                onPress={() => handleApplyCoupon(c.promo_code)}
                              >
                                <Text style={[styles.couponChipText, { color: colors.accent }]}>
                                  {c.promo_code} ({c.discount_percent || 'Offer'})
                                </Text>
                              </TouchableOpacity>
                            ))}
                        </ScrollView>
                      )}
                    </>
                  )}
                </View>
              )}
            </View>

            {/* Tax & Round-Off Summary */}
            <View style={[styles.breakdownBox, { backgroundColor: colors.background }]}>
              <View style={styles.breakRow}>
                <Text style={[styles.breakLabel, { color: colors.textSecondary }]}>Subtotal</Text>
                <Text style={[styles.breakValue, { color: colors.text }]}>₹{subtotal.toFixed(2)}</Text>
              </View>
              {calculatedDiscount > 0 && (
                <View style={styles.breakRow}>
                  <Text style={[styles.breakLabel, { color: colors.success }]}>Discount</Text>
                  <Text style={[styles.breakValue, { color: colors.success }]}>
                    - ₹{calculatedDiscount.toFixed(2)}
                  </Text>
                </View>
              )}
              <View style={styles.breakRow}>
                <Text style={[styles.breakLabel, { color: colors.textSecondary }]}>Taxable Amount</Text>
                <Text style={[styles.breakValue, { color: colors.text }]}>
                  ₹{taxable.toFixed(2)}
                </Text>
              </View>
              <View style={styles.breakRow}>
                <Text style={[styles.breakLabel, { color: colors.textSecondary }]}>GST (CGST + SGST)</Text>
                <Text style={[styles.breakValue, { color: colors.text }]}>
                  ₹{(cgst + sgst).toFixed(2)}
                </Text>
              </View>
              {Math.abs(roundOff) > 0.001 && (
                <View style={styles.breakRow}>
                  <Text style={[styles.breakLabel, { color: colors.textSecondary }]}>Round Off (Nearest ₹1)</Text>
                  <Text style={[styles.breakValue, { color: roundOff >= 0 ? colors.success : colors.warning }]}>
                    {roundOff >= 0 ? `+ ₹${roundOff.toFixed(2)}` : `- ₹${Math.abs(roundOff).toFixed(2)}`}
                  </Text>
                </View>
              )}
            </View>
          </View>
        )}

        {/* 4. Customer Details */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>3. Customer</Text>

          {/* Optional Customer GSTIN with DB / API Auto-Fetch */}
          <View style={styles.gstBlock}>
            <View style={styles.gstLabelRow}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                Customer GSTIN (Optional)
              </Text>
              {isGstSearching && (
                <Text style={[styles.gstStatusText, { color: colors.accent }]}>Fetching GST...</Text>
              )}
              {!isGstSearching && gstSearchResult && (
                <Text style={[styles.gstStatusText, { color: '#16A34A' }]}>
                  ✓ {gstSearchResult.source === 'database' ? 'Found in DB' : 'Verified'}
                </Text>
              )}
            </View>
            <View style={styles.gstInputRow}>
              <TextInput
                style={[
                  styles.input,
                  {
                    flex: 1,
                    backgroundColor: colors.background,
                    borderColor: gstSearchError ? colors.danger : colors.border,
                    color: colors.text,
                    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
                  },
                ]}
                placeholder="15-char GSTIN (optional)"
                placeholderTextColor={colors.textMuted}
                value={customerGstin}
                maxLength={15}
                autoCapitalize="characters"
                autoCorrect={false}
                onChangeText={(text) => {
                  const val = text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 15);
                  setCustomerGstin(val);
                  setGstSearchError('');
                  if (val.length === 15 && GSTIN_REGEX.test(val)) {
                    handleGstLookup(val);
                  } else if (val.length < 15) {
                    setGstSearchResult(null);
                  }
                }}
              />
              <TouchableOpacity
                style={[
                  styles.gstFetchBtn,
                  (isGstSearching || customerGstin.trim().length < 15) && { opacity: 0.5 },
                ]}
                disabled={isGstSearching || customerGstin.trim().length < 15}
                onPress={() => handleGstLookup(customerGstin)}
                activeOpacity={0.85}
              >
                {isGstSearching ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="search" size={14} color="#FFFFFF" />
                    <Text style={styles.gstFetchBtnText}>Fetch</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
            {!!gstSearchError && (
              <Text style={[styles.gstErrText, { color: colors.danger }]}>{gstSearchError}</Text>
            )}
          </View>

          <View style={[styles.phoneRow, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <Text style={styles.countryCode}>+91</Text>
            <TextInput
              style={[styles.phoneInput, { color: colors.text }]}
              placeholder="Customer Mobile (Optional)"
              placeholderTextColor={colors.textMuted}
              value={customerPhone}
              onChangeText={setCustomerPhone}
              keyboardType="phone-pad"
              maxLength={10}
            />
          </View>

          <TextInput
            style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
            placeholder="Customer Name"
            placeholderTextColor={colors.textMuted}
            value={customerName}
            onChangeText={setCustomerName}
          />

          <TextInput
            style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
            placeholder="Vehicle No. (Optional)"
            placeholderTextColor={colors.textMuted}
            value={customerVehicleNo}
            onChangeText={(t) => setCustomerVehicleNo(t.toUpperCase())}
            autoCapitalize="characters"
          />

          {/* Optional Billing Address */}
          <TextInput
            style={[
              styles.textarea,
              { backgroundColor: colors.background, borderColor: colors.border, color: colors.text },
            ]}
            placeholder="Billing Address (Optional — auto-filled from GST if available)"
            placeholderTextColor={colors.textMuted}
            value={customerAddress}
            onChangeText={setCustomerAddress}
            multiline
            numberOfLines={2}
            textAlignVertical="top"
          />
        </View>

        {/* 4. Optional Transporter Details */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>4. Transporter Details (Optional)</Text>

          <TextInput
            style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
            placeholder="Transporter Name (Optional)"
            placeholderTextColor={colors.textMuted}
            value={transporterName}
            onChangeText={setTransporterName}
          />

          <View style={[styles.twoCol, isSmallPhone && { flexDirection: 'column' }]}>
            <TextInput
              style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }, !isSmallPhone && { flex: 1 }]}
              placeholder="Vehicle No. (Optional)"
              placeholderTextColor={colors.textMuted}
              value={vehicleNo}
              onChangeText={(t) => setVehicleNo(t.toUpperCase())}
              autoCapitalize="characters"
            />
            <TextInput
              style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }, !isSmallPhone && { flex: 1 }]}
              placeholder="Driver Number (Optional)"
              placeholderTextColor={colors.textMuted}
              value={driverNumber}
              onChangeText={setDriverNumber}
              keyboardType="phone-pad"
              maxLength={10}
            />
          </View>
        </View>

        {/* 5. Optional Shipping Details */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.shippingHeaderRow}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>5. Shipping Details (Optional)</Text>
            <TouchableOpacity
              style={styles.sameAddrToggle}
              onPress={() => setSameAsBillingDetails((prev) => !prev)}
              activeOpacity={0.75}
            >
              <Ionicons
                name={sameAsBillingDetails ? 'checkbox' : 'square-outline'}
                size={18}
                color={sameAsBillingDetails ? colors.accent : colors.textSecondary}
              />
              <Text style={[styles.sameAddrText, { color: colors.accent }]}>Same as Billing</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.gstBlock}>
            <View style={styles.gstLabelRow}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                Shipping GSTIN (Optional)
              </Text>
              {isShippingGstSearching && (
                <Text style={[styles.gstStatusText, { color: colors.accent }]}>Fetching GST...</Text>
              )}
              {!isShippingGstSearching && shippingGstSearchResult && (
                <Text style={[styles.gstStatusText, { color: '#16A34A' }]}>
                  ✓ {shippingGstSearchResult.source === 'database' ? 'Found in DB' : 'Verified'}
                </Text>
              )}
            </View>
            <View style={styles.gstInputRow}>
              <TextInput
                style={[
                  styles.input,
                  {
                    flex: 1,
                    backgroundColor: colors.background,
                    borderColor: shippingGstSearchError ? colors.danger : colors.border,
                    color: colors.text,
                    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
                  },
                ]}
                placeholder="15-char Shipping GSTIN (optional)"
                placeholderTextColor={colors.textMuted}
                value={shippingGstin}
                maxLength={15}
                autoCapitalize="characters"
                autoCorrect={false}
                onChangeText={(text) => {
                  setSameAsBillingDetails(false);
                  const val = text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 15);
                  setShippingGstin(val);
                  setShippingGstSearchError('');
                  if (val.length === 15 && GSTIN_REGEX.test(val)) {
                    handleGstLookup(val, 'shipping');
                  } else if (val.length < 15) {
                    setShippingGstSearchResult(null);
                  }
                }}
              />
              <TouchableOpacity
                style={[
                  styles.gstFetchBtn,
                  (isShippingGstSearching || shippingGstin.trim().length < 15) && { opacity: 0.5 },
                ]}
                disabled={isShippingGstSearching || shippingGstin.trim().length < 15}
                onPress={() => handleGstLookup(shippingGstin, 'shipping')}
                activeOpacity={0.85}
              >
                {isShippingGstSearching ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="search" size={14} color="#FFFFFF" />
                    <Text style={styles.gstFetchBtnText}>Fetch</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
            {!!shippingGstSearchError && (
              <Text style={[styles.gstErrText, { color: colors.danger }]}>{shippingGstSearchError}</Text>
            )}
          </View>

          <View style={[styles.twoCol, isSmallPhone && { flexDirection: 'column' }]}>
            <TextInput
              style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }, !isSmallPhone && { flex: 1 }]}
              placeholder="Shipping Name (Optional)"
              placeholderTextColor={colors.textMuted}
              value={shippingName}
              onChangeText={(val) => {
                setSameAsBillingDetails(false);
                setShippingName(val);
              }}
            />
            <TextInput
              style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }, !isSmallPhone && { flex: 1 }]}
              placeholder="Shipping Phone (Optional)"
              placeholderTextColor={colors.textMuted}
              value={shippingPhone}
              onChangeText={(val) => {
                setSameAsBillingDetails(false);
                setShippingPhone(val);
              }}
              keyboardType="phone-pad"
              maxLength={10}
            />
          </View>

          <TextInput
            style={[
              styles.textarea,
              { backgroundColor: colors.background, borderColor: colors.border, color: colors.text },
            ]}
            placeholder="Delivery / Shipping Address (Optional)"
            placeholderTextColor={colors.textMuted}
            value={shippingAddress}
            onChangeText={(val) => {
              setSameAsBillingDetails(false);
              setShippingAddress(val);
            }}
            multiline
            numberOfLines={2}
            textAlignVertical="top"
          />
        </View>

        {/* 6. All 4 Payment Modes */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>6. Mode of Payment</Text>
          <View style={styles.payGrid}>
            {PAYMENT_MODES.map((m) => {
              const active = paymentMethod === m.value;
              return (
                <TouchableOpacity
                  key={m.value}
                  style={[
                    styles.payCard,
                    { backgroundColor: colors.background, borderColor: colors.border },
                    active && styles.payCardActive,
                  ]}
                  onPress={() => {
                    Haptics.selectionAsync();
                    setPaymentMethod(m.value);
                    setPaymentRef('');
                  }}
                  activeOpacity={0.82}
                >
                  <Ionicons
                    name={m.icon}
                    size={16}
                    color={active ? '#FFFFFF' : colors.textSecondary}
                  />
                  <Text style={[styles.payText, { color: colors.textSecondary }, active && styles.payTextActive]} numberOfLines={1}>
                    {m.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {paymentMethod === 'UPI' && (
            <TextInput
              style={[styles.input, { marginTop: 4, backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
              placeholder="UPI Ref / UTR Number (Optional)"
              placeholderTextColor={colors.textMuted}
              value={paymentRef}
              onChangeText={setPaymentRef}
            />
          )}

          {paymentMethod === 'Bank Transfer' && (
            <TextInput
              style={[styles.input, { marginTop: 4, backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
              placeholder="Bank UTR / IMPS Reference No *"
              placeholderTextColor={colors.textMuted}
              value={paymentRef}
              onChangeText={setPaymentRef}
              autoCapitalize="characters"
            />
          )}

          {paymentMethod === 'Cash' && (
            <View style={styles.cashRow}>
              <TextInput
                style={[styles.input, { flex: 1, backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
                placeholder={`Cash Received (₹${grandTotal})`}
                placeholderTextColor={colors.textMuted}
                value={cashTendered}
                onChangeText={setCashTendered}
                keyboardType="numeric"
              />
              <View style={[styles.changeBox, { backgroundColor: colors.successLight }]}>
                <Text style={[styles.changeLabel, { color: colors.textSecondary }]}>Change</Text>
                <Text style={[styles.changeValue, { color: colors.success }]}>₹{changeReturn.toFixed(2)}</Text>
              </View>
            </View>
          )}

          {paymentMethod === 'Credit' && (
            <View style={[styles.creditNote, { backgroundColor: colors.accentLight }]}>
              <Ionicons name="information-circle-outline" size={16} color={colors.accent} />
              <Text style={[styles.creditNoteText, { color: colors.primary }]}>
                Billed under Revolving Credit (30 Days)
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Sticky Bottom Checkout Bar */}
      <View style={styles.checkoutBar}>
        <View style={styles.totalBlock}>
          <Text style={styles.totalMeta}>
            {totalQty > 0
              ? `${totalQty} item${totalQty > 1 ? 's' : ''} • Rounded`
              : 'No items added'}
          </Text>
          <Text style={styles.totalAmount}>₹{grandTotal.toLocaleString('en-IN')}</Text>
        </View>

        <TouchableOpacity
          style={[
            styles.billBtn,
            (submitting || cartItems.length === 0) && styles.billBtnMuted,
          ]}
          onPress={handleGenerateInvoice}
          disabled={submitting}
          activeOpacity={0.85}
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Ionicons name="receipt-outline" size={18} color="#FFFFFF" />
              <Text style={styles.billBtnText}>Generate Bill</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Full Visual Tax Invoice Modal (matches web InvoiceModal) */}
      <InvoiceModal
        visible={isSuccessModalOpen}
        onClose={() => setIsSuccessModalOpen(false)}
        invoice={generatedInvoice}
      />

      {/* Approved B2B Orders Modal */}
      <Modal visible={isB2BModalOpen} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalSheet,
              { backgroundColor: colors.surface, paddingBottom: Math.max(insets.bottom, 16) + 8 },
            ]}
          >
            <View style={[styles.sheetTop, { borderBottomColor: colors.border }]}>
              <View style={styles.sheetTitleWrap}>
                <Ionicons name="briefcase" size={22} color={colors.accent} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.sheetTitle, { color: colors.text }]}>
                    Approved B2B Orders ({approvedOrders.length})
                  </Text>
                  <Text style={[styles.sheetSub, { color: colors.textSecondary }]}>
                    Tap an order to load items and generate a GST invoice
                  </Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setIsB2BModalOpen(false)}>
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 360, marginTop: 12 }}>
              {approvedOrders.map((ord) => {
                const estTotal =
                  parseFloat(String(ord.total_estimated_value ?? ord.total_amount ?? 0)) || 0;
                return (
                  <View
                    key={String(ord.id)}
                    style={[styles.b2bOrderCard, { backgroundColor: colors.background, borderColor: colors.border }]}
                  >
                    <View style={styles.b2bOrderTop}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.b2bOrderNum, { color: colors.accent }]}>
                          {ord.order_number}
                        </Text>
                        <Text style={[styles.b2bOrderComp, { color: colors.text }]} numberOfLines={1}>
                          {ord.distributor_company || ord.distributor_name}
                        </Text>
                      </View>
                      <Text style={[styles.b2bOrderAmt, { color: colors.primary }]}>
                        ₹{estTotal.toLocaleString('en-IN')}
                      </Text>
                    </View>

                    <Text style={[styles.b2bOrderItems, { color: colors.textSecondary }]} numberOfLines={2}>
                      {(ord.items || [])
                        .map((i) => `${i.product_name} (${i.pack_size}) × ${i.quantity}`)
                        .join(', ')}
                    </Text>

                    <TouchableOpacity
                      style={styles.b2bLoadBtn}
                      onPress={() => handleLoadB2BOrder(ord)}
                      activeOpacity={0.85}
                    >
                      <Ionicons name="receipt-outline" size={16} color="#FFFFFF" />
                      <Text style={styles.b2bLoadBtnText}>Load & Generate Invoice</Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 14,
    paddingBottom: 24,
    gap: 12,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
    gap: 10,
  },
  loadingText: {
    color: Colors.textSecondary,
    fontSize: 14,
  },
  depotBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surface,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  depotLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    marginRight: 8,
  },
  depotName: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.successLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.success,
  },
  liveText: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.success,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.text,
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
  noMatchText: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    paddingVertical: 12,
  },
  productGroup: {
    gap: 8,
    paddingTop: 4,
  },
  productName: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  variantGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  variantCard: {
    backgroundColor: Colors.background,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 3,
  },
  variantCardActive: {
    backgroundColor: Colors.accentLight,
    borderColor: Colors.accent,
    borderWidth: 1.5,
  },
  variantCardDisabled: {
    opacity: 0.55,
    backgroundColor: Colors.dangerLight,
    borderColor: '#FECACA',
  },
  variantTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 4,
  },
  variantTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
    lineHeight: 17,
  },
  variantSize: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  variantBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  qtyBadge: {
    backgroundColor: Colors.accent,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
  },
  qtyBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  variantPrice: {
    fontSize: 16,
    fontWeight: '900',
    color: Colors.primary,
  },
  variantStock: {
    fontSize: 11,
    fontWeight: '600',
  },
  cartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  clearText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.danger,
  },
  cartItem: {
    backgroundColor: Colors.background,
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  cartTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  cartItemName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
  },
  cartBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cartRate: {
    fontSize: 12,
    color: Colors.textSecondary,
    minWidth: 64,
  },
  cartPriceEditRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  cartRatePrefix: {
    fontSize: 12,
    fontWeight: '700',
  },
  cartPriceInput: {
    minWidth: 64,
    height: 28,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
    borderRadius: 6,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  cartRateSuffix: {
    fontSize: 11,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnAdd: {
    backgroundColor: Colors.primary,
  },
  stepQty: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.text,
    minWidth: 20,
    textAlign: 'center',
  },
  cartTotal: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.text,
    minWidth: 60,
    textAlign: 'right',
  },
  discountBlock: {
    gap: 8,
    paddingTop: 4,
  },
  discountLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  discountPills: {
    flexDirection: 'row',
    gap: 8,
  },
  discPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  discPillActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  discText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  discTextActive: {
    color: '#FFFFFF',
  },
  couponBox: {
    gap: 8,
  },
  couponInputRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  applyCouponBtn: {
    backgroundColor: Colors.accent,
    paddingHorizontal: 16,
    height: 44,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  applyCouponText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  couponErrText: {
    fontSize: 11,
    color: Colors.danger,
    fontWeight: '600',
  },
  couponChipsRow: {
    gap: 8,
  },
  couponChip: {
    backgroundColor: Colors.accentLight,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
  },
  couponChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.accent,
  },
  appliedCouponBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.successLight,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: Colors.success,
  },
  appliedCouponCode: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.success,
  },
  appliedCouponSub: {
    fontSize: 11,
    color: Colors.textSecondary,
  },
  breakdownBox: {
    backgroundColor: Colors.background,
    borderRadius: 10,
    padding: 12,
    gap: 6,
  },
  breakRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  breakLabel: {
    flex: 1,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  breakValue: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.text,
    textAlign: 'right',
    flexShrink: 0,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
  },
  countryCode: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.accent,
    marginRight: 8,
  },
  phoneInput: {
    flex: 1,
    height: 44,
    fontSize: 14,
    color: Colors.text,
  },
  twoCol: {
    flexDirection: 'row',
    gap: 10,
  },
  input: {
    height: 44,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 14,
    color: Colors.text,
  },
  gstBlock: {
    gap: 5,
  },
  gstLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  gstStatusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  gstInputRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  gstFetchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: Colors.accent,
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  gstFetchBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  gstErrText: {
    fontSize: 11,
    fontWeight: '600',
  },
  textarea: {
    minHeight: 64,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: Colors.text,
  },
  shippingHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
  },
  sameAddrToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  sameAddrText: {
    fontSize: 12,
    fontWeight: '700',
  },
  payGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  payCard: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  payCardActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  payText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  payTextActive: {
    color: '#FFFFFF',
  },
  cashRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  changeBox: {
    backgroundColor: Colors.successLight,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
  },
  changeLabel: {
    fontSize: 10,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  changeValue: {
    fontSize: 15,
    fontWeight: '900',
    color: Colors.success,
  },
  creditNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.accentLight,
    padding: 10,
    borderRadius: 10,
  },
  creditNoteText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.primary,
  },
  checkoutBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#06142F',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(56, 189, 248, 0.16)',
  },
  totalBlock: {
    flex: 1,
  },
  totalMeta: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '600',
  },
  totalAmount: {
    fontSize: 20,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  billBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: Colors.accent,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 24,
  },
  billBtnMuted: {
    opacity: 0.65,
  },
  billBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
  },
  sheetTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    paddingBottom: 12,
  },
  sheetTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.text,
  },
  sheetSub: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  previewCard: {
    backgroundColor: Colors.background,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    marginVertical: 14,
    gap: 8,
  },
  previewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  previewLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  previewVal: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.text,
    textAlign: 'right',
    flexShrink: 1,
  },
  sheetActions: {
    gap: 10,
  },
  whatsappBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#25D366',
    paddingVertical: 13,
    borderRadius: 12,
  },
  printBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.accentLight,
    paddingVertical: 13,
    borderRadius: 12,
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14,
  },
  b2bBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  b2bBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  b2bBannerText: {
    fontSize: 13,
    fontWeight: '700',
  },
  b2bBannerLink: {
    fontSize: 13,
    fontWeight: '800',
  },
  b2bActiveBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    gap: 8,
  },
  b2bActiveText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
  },
  b2bCancelText: {
    fontSize: 12,
    fontWeight: '800',
  },
  b2bOrderCard: {
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    marginBottom: 10,
    gap: 8,
  },
  b2bOrderTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  b2bOrderNum: {
    fontSize: 12,
    fontWeight: '800',
  },
  b2bOrderComp: {
    fontSize: 14,
    fontWeight: '800',
  },
  b2bOrderAmt: {
    fontSize: 15,
    fontWeight: '900',
  },
  b2bOrderItems: {
    fontSize: 12,
    lineHeight: 17,
  },
  b2bLoadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.accent,
    paddingVertical: 10,
    borderRadius: 10,
  },
  b2bLoadBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
