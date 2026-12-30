<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CompanySetting;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class InvoiceController extends Controller
{
    public function index(Request $request)
    {
        $query = DB::table('invoices')
            ->leftJoin('inventory_locations', 'invoices.location_id', '=', 'inventory_locations.id')
            ->select('invoices.*', 'inventory_locations.name as location_name');

        if ($request->filled('distributor_phone') || $request->filled('phone') || $request->filled('distributor_company')) {
            $phone = $request->query('distributor_phone', $request->query('phone', ''));
            $cleanPhone = preg_replace('/\D/', '', $phone);
            $company = strtolower(trim($request->query('distributor_company', '')));
            $name = strtolower(trim($request->query('distributor_name', '')));

            $query->where(function ($q) use ($cleanPhone, $company, $name) {
                $hasCond = false;
                if (strlen($cleanPhone) >= 10) {
                    $last10 = substr($cleanPhone, -10);
                    $q->where('invoices.customer_phone', 'LIKE', "%{$last10}%");
                    $hasCond = true;
                }
                if (!empty($company) && strlen($company) >= 3) {
                    if ($hasCond) {
                        $q->orWhereRaw('LOWER(invoices.customer_name) LIKE ?', ["%{$company}%"]);
                    } else {
                        $q->whereRaw('LOWER(invoices.customer_name) LIKE ?', ["%{$company}%"]);
                        $hasCond = true;
                    }
                }
                if (!empty($name) && strlen($name) >= 3) {
                    if ($hasCond) {
                        $q->orWhereRaw('LOWER(invoices.customer_name) LIKE ?', ["%{$name}%"]);
                    } else {
                        $q->whereRaw('LOWER(invoices.customer_name) LIKE ?', ["%{$name}%"]);
                    }
                }
            });
        } elseif ($request->filled('customer_name')) {
            $name = strtolower(trim($request->query('customer_name')));
            $query->whereRaw('LOWER(invoices.customer_name) LIKE ?', ["%{$name}%"]);
        }

        $invoices = $query->orderBy('invoices.created_at', 'desc')->get();

        $invoiceIds = $invoices->pluck('id')->toArray();
        $items = DB::table('invoice_items')
            ->join('invoices', 'invoice_items.invoice_id', '=', 'invoices.id')
            ->join('product_pack_variants', 'invoice_items.variant_id', '=', 'product_pack_variants.id')
            ->join('products', 'product_pack_variants.product_id', '=', 'products.id')
            ->whereIn('invoice_items.invoice_id', $invoiceIds)
            ->select(
                'invoice_items.*',
                'products.name as product_name',
                'product_pack_variants.pack_size',
                'product_pack_variants.sku',
                DB::raw("COALESCE(NULLIF(invoice_items.batch_number, ''), (SELECT ib.batch_number FROM inventory_batches ib WHERE ib.variant_id = invoice_items.variant_id AND ib.location_id = invoices.location_id ORDER BY ib.updated_at DESC LIMIT 1), (SELECT ib2.batch_number FROM inventory_batches ib2 WHERE ib2.variant_id = invoice_items.variant_id ORDER BY ib2.updated_at DESC LIMIT 1)) as batch_number")
            )
            ->get()
            ->groupBy('invoice_id');

        $result = $invoices->map(function ($inv) use ($items) {
            $inv->items = $items->get($inv->id, []);
            return $inv;
        });

        return response()->json(['success' => true, 'data' => $result]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'customer_name' => [
                'required',
                'string',
                'min:3',
                'max:120'
            ],
            'customer_phone' => [
                'nullable',
                'string',
                'regex:/^(\+91[\-\s]?)?[6-9]\d{9}$/'
            ],
            'customer_vehicle_number' => [
                'nullable',
                'string',
                'max:30',
                'regex:/^([A-Za-z]{2}[\s\-]?[0-9]{1,2}[\s\-]?[A-Za-z]{0,3}[\s\-]?[0-9]{4}|[0-9]{2}[\s\-]?BH[\s\-]?[0-9]{4}[\s\-]?[A-Za-z]{1,2}|Counter Sale|Direct Counter Sale)$/i'
            ],
            'customer_gstin' => [
                'nullable',
                'string',
                'max:20',
                'regex:/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/i'
            ],
            'customer_address' => 'nullable|string|max:1000',
            'shipping_name' => 'nullable|string|max:150',
            'shipping_gstin' => [
                'nullable',
                'string',
                'max:20',
                'regex:/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/i'
            ],
            'shipping_phone' => [
                'nullable',
                'string',
                'max:25',
                'regex:/^(\+91[\-\s]?)?[6-9]\d{9}$/'
            ],
            'shipping_address' => 'nullable|string|max:1000',
            'transporter_name' => 'nullable|string|max:150',
            'vehicle_number' => [
                'nullable',
                'string',
                'max:30',
                'regex:/^([A-Za-z]{2}[\s\-]?[0-9]{1,2}[\s\-]?[A-Za-z]{0,3}[\s\-]?[0-9]{4}|[0-9]{2}[\s\-]?BH[\s\-]?[0-9]{4}[\s\-]?[A-Za-z]{1,2}|Counter Sale|Direct Counter Sale)$/i'
            ],
            'driver_number' => [
                'nullable',
                'string',
                'max:25',
                'regex:/^(\+91[\-\s]?)?[6-9]\d{9}$/'
            ],
            'location_id' => 'required|uuid|exists:inventory_locations,id',
            'operator_name' => 'nullable|string|max:100',
            'items' => 'required|array|min:1',
            'items.*.sku' => 'required|string',
            'items.*.qty' => 'required|integer|min:1',
            'items.*.unit_price' => 'required|numeric|min:0',
            'discount_amount' => 'nullable|numeric|min:0',
            'discount_type' => 'nullable|string|max:50',
            'coupon_code' => 'nullable|string|max:50',
            'payment_method' => 'nullable|string',
            'payment_ref' => 'nullable|string|max:100',
            'distributor_id' => 'nullable|uuid',
            'distributor_order_id' => 'nullable|uuid',
            'payment_mode' => 'nullable|string',
            'paid_amount' => 'nullable|numeric|min:0',
            'credit_amount' => 'nullable|numeric|min:0'
        ], [
            'customer_name.required' => 'Customer / Fleet Name is required.',
            'customer_name.min' => 'Customer / Fleet Name must be at least 3 characters.',
            'customer_phone.regex' => 'Please enter a valid 10-digit Indian mobile number (e.g. 9853675971 or +91 9853675971).',
            'customer_gstin.regex' => 'Invalid GSTIN format. Must be 15 alphanumeric characters (e.g. 21AABCU9603R1ZM).',
            'shipping_gstin.regex' => 'Invalid Shipping GSTIN format. Must be 15 alphanumeric characters (e.g. 21AABCU9603R1ZM).',
            'shipping_phone.regex' => 'Please enter a valid 10-digit Shipping mobile number (e.g. 9853675971 or +91 9853675971).',
            'vehicle_number.regex' => 'Invalid vehicle registration format (e.g. OD05AX4892 or 22BH1234AA).',
            'customer_vehicle_number.regex' => 'Invalid customer vehicle registration format (e.g. OD05AX4892 or 22BH1234AA).',
            'driver_number.regex' => 'Please enter a valid 10-digit Driver mobile number (e.g. 9853675971 or +91 9853675971).'
        ]);

        return DB::transaction(function () use ($validated, $request) {
            $locationId = $validated['location_id'];
            $items = $validated['items'];

            // 1. Strict Stock Check with Lock
            foreach ($items as $item) {
                $variant = DB::table('product_pack_variants')->where('sku', $item['sku'])->first();
                if (!$variant) {
                    return response()->json(['success' => false, 'message' => "SKU {$item['sku']} not found."], 422);
                }

                $batch = DB::table('inventory_batches')
                    ->where('location_id', $locationId)
                    ->where('variant_id', $variant->id)
                    ->lockForUpdate()
                    ->first();

                if (!$batch || $batch->available_stock < $item['qty']) {
                    $avail = $batch ? $batch->available_stock : 0;
                    return response()->json([
                        'success' => false,
                        'message' => "Anti-Overbilling Protection: Requested {$item['qty']} units for {$item['sku']}, but only {$avail} units are physically available in stock."
                    ], 422);
                }
            }

            // 2. Dynamic Product-Wise GST Calculations (Inclusive vs Exclusive) with Discount Support
            $rawSubtotal = 0;
            foreach ($items as $i) {
                $rawSubtotal += ($i['unit_price'] * $i['qty']);
            }

            $requestedDiscount = floatval($validated['discount_amount'] ?? $request->input('discount') ?? 0);
            $finalDiscount = min($rawSubtotal, max(0, $requestedDiscount));
            $discountRatio = $rawSubtotal > 0 ? ($finalDiscount / $rawSubtotal) : 0;

            $subtotal = $rawSubtotal;
            $totalTaxable = 0;
            $totalCgst = 0;
            $totalSgst = 0;
            $grandTotal = 0;

            foreach ($items as $i) {
                $rawAmount = $i['unit_price'] * $i['qty'];
                $lineDiscount = $rawAmount * $discountRatio;
                $lineNet = max(0, $rawAmount - $lineDiscount);

                $productInfo = DB::table('product_pack_variants')
                    ->join('products', 'product_pack_variants.product_id', '=', 'products.id')
                    ->where('product_pack_variants.sku', $i['sku'])
                    ->select('products.gst_rate', 'products.is_gst_inclusive')
                    ->first();

                $gstRate = ($productInfo && isset($productInfo->gst_rate)) ? floatval($productInfo->gst_rate) : floatval(CompanySetting::getValue('default_gst_rate', 18.00));
                $isInclusive = ($productInfo && isset($productInfo->is_gst_inclusive)) ? (bool) $productInfo->is_gst_inclusive : true;

                if ($isInclusive) {
                    // MRP includes GST -> Extract base taxable from net line
                    $lineTaxable = $lineNet / (1 + ($gstRate / 100));
                    $lineGst = $lineNet - $lineTaxable;
                    $lineFinalTotal = $lineNet;
                } else {
                    // MRP excludes GST -> Add GST on top of net line
                    $lineTaxable = $lineNet;
                    $lineGst = $lineNet * ($gstRate / 100);
                    $lineFinalTotal = $lineTaxable + $lineGst;
                }

                $totalTaxable += $lineTaxable;
                $totalCgst += ($lineGst / 2);
                $totalSgst += ($lineGst / 2);
                $grandTotal += $lineFinalTotal;
            }

            $taxable = round($totalTaxable, 2);
            $cgst = round($totalCgst, 2);
            $sgst = round($totalSgst, 2);

            // Standard GST Rule of Rounding Off (Section 170 of CGST Act 2017):
            // If paise < 0.50 (e.g. 150.49), round down to 150.00
            // If paise >= 0.50 (e.g. 150.51), round up to 151.00
            $unroundedTotal = $grandTotal;
            $grandTotal = round($unroundedTotal);
            $roundOff = round($grandTotal - ($taxable + $cgst + $sgst), 2);

            $invoiceId = (string) Str::uuid();

            // Dynamic Sequential Invoice Number using configured prefix & starting index
            $resolvedInvoice = CompanySetting::resolveNextInvoiceNumber(null, null, true);
            $invoiceNumber = $resolvedInvoice['invoice_number'];

            // 2b. Payment Mode, Credit, and Distributor Linking
            $paymentMode = $request->input('payment_mode', 'FULL_PAID');
            $distId = $request->input('distributor_id');
            $distOrderId = $request->input('distributor_order_id');

            // Auto-detect distributor profile by phone or company if ID not supplied
            if (!$distId) {
                $cleanPhone = preg_replace('/\D/', '', $validated['customer_phone'] ?? '');
                if (strlen($cleanPhone) >= 10) {
                    $last10 = substr($cleanPhone, -10);
                    $matched = DB::table('distributor_profiles')->where('phone', 'LIKE', "%{$last10}%")->first();
                    if ($matched)
                        $distId = $matched->id;
                }
            }

            $paidAmount = $grandTotal;
            $creditAmount = 0.00;

            if ($paymentMode === 'FULL_CREDIT') {
                $paidAmount = 0.00;
                $creditAmount = $grandTotal;
            } elseif ($paymentMode === 'PART_CREDIT') {
                $paidAmount = round(floatval($request->input('paid_amount', 0)), 2);
                $creditAmount = round(max(0, $grandTotal - $paidAmount), 2);
            }

            // If Credit is being utilized, validate against Distributor's available credit limit
            if ($creditAmount > 0) {
                if (!$distId) {
                    return response()->json([
                        'success' => false,
                        'message' => 'Credit billing is only permitted for registered and verified B2B Distributors.'
                    ], 422);
                }

                $dist = DB::table('distributor_profiles')->where('id', $distId)->lockForUpdate()->first();
                if (!$dist) {
                    return response()->json([
                        'success' => false,
                        'message' => 'Associated Distributor Profile not found for credit billing.'
                    ], 404);
                }

                $creditLimit = floatval($dist->credit_limit ?? 0);
                $currentOutstanding = floatval($dist->outstanding_credit ?? 0);
                $availableCredit = max(0, $creditLimit - $currentOutstanding);

                if ($creditAmount > $availableCredit) {
                    return response()->json([
                        'success' => false,
                        'message' => "Credit Limit Exceeded: B2B Credit of ₹" . number_format($creditAmount, 2) .
                            " exceeds available credit limit ₹" . number_format($availableCredit, 2) .
                            " (Approved Limit: ₹" . number_format($creditLimit, 2) .
                            ", Current Outstanding: ₹" . number_format($currentOutstanding, 2) . "). Please collect a partial upfront payment."
                    ], 422);
                }

                $newOutstanding = round($currentOutstanding + $creditAmount, 2);
            }

            $paymentStatus = 'PAID';
            if ($creditAmount > 0 && $paidAmount > 0) {
                $paymentStatus = 'PART_CREDIT';
            } elseif ($creditAmount > 0) {
                $paymentStatus = 'ON_CREDIT';
            }

            $basePaymentMethod = $validated['payment_method'] ?? 'Cash';
            if ($paymentMode === 'FULL_CREDIT') {
                $finalPaymentMethod = 'Revolving Credit (30 Days)';
            } elseif ($paymentMode === 'PART_CREDIT') {
                $finalPaymentMethod = "{$basePaymentMethod} (₹" . number_format($paidAmount, 2) . ") + Credit (₹" . number_format($creditAmount, 2) . ")";
            } else {
                $paymentRef = !empty($validated['payment_ref']) ? trim($validated['payment_ref']) : null;
                $finalPaymentMethod = $paymentRef ? "{$basePaymentMethod} (UTR: {$paymentRef})" : $basePaymentMethod;
            }

            // Insert Invoice Record first
            DB::table('invoices')->insert([
                'id' => $invoiceId,
                'invoice_number' => $invoiceNumber,
                'location_id' => $locationId,
                'operator_name' => !empty($validated['operator_name']) ? $validated['operator_name'] : null,
                'customer_name' => $validated['customer_name'],
                'customer_phone' => $validated['customer_phone'] ?? '',
                'customer_vehicle_number' => !empty($validated['customer_vehicle_number']) ? strtoupper(trim($validated['customer_vehicle_number'])) : null,
                'customer_gstin' => !empty($validated['customer_gstin']) ? strtoupper(trim($validated['customer_gstin'])) : null,
                'customer_address' => !empty($validated['customer_address']) ? trim($validated['customer_address']) : null,
                'shipping_name' => !empty($validated['shipping_name']) ? trim($validated['shipping_name']) : null,
                'shipping_gstin' => !empty($validated['shipping_gstin']) ? strtoupper(trim($validated['shipping_gstin'])) : null,
                'shipping_phone' => !empty($validated['shipping_phone']) ? trim($validated['shipping_phone']) : null,
                'shipping_address' => !empty($validated['shipping_address']) ? trim($validated['shipping_address']) : null,
                'distributor_id' => $distId,
                'distributor_order_id' => $distOrderId,
                'transporter_name' => !empty($validated['transporter_name']) ? trim($validated['transporter_name']) : null,
                'vehicle_number' => !empty($validated['vehicle_number']) ? strtoupper(trim($validated['vehicle_number'])) : null,
                'driver_number' => !empty($validated['driver_number']) ? trim($validated['driver_number']) : null,
                'subtotal' => round($subtotal, 2),
                'discount_amount' => round($finalDiscount, 2),
                'taxable_amount' => $taxable,
                'cgst_amount' => $cgst,
                'sgst_amount' => $sgst,
                'grand_total' => $grandTotal,
                'paid_amount' => round($paidAmount, 2),
                'credit_amount' => round($creditAmount, 2),
                'payment_method' => $finalPaymentMethod,
                'payment_status' => $paymentStatus,
                'is_sms_sent' => true,
                'created_at' => now(),
                'updated_at' => now()
            ]);

            // If Credit is used, record debt and credit ledger transaction
            if ($creditAmount > 0 && $distId) {
                DB::table('distributor_profiles')->where('id', $distId)->update([
                    'outstanding_credit' => $newOutstanding,
                    'updated_at' => now()
                ]);

                DB::table('distributor_credit_transactions')->insert([
                    'id' => (string) Str::uuid(),
                    'distributor_id' => $distId,
                    'invoice_id' => $invoiceId,
                    'type' => 'DEBIT_INVOICE',
                    'amount' => $creditAmount,
                    'balance_after' => $newOutstanding,
                    'payment_method' => $paymentMode === 'PART_CREDIT' ? ($basePaymentMethod . ' + CREDIT') : 'CREDIT',
                    'reference_no' => $invoiceNumber,
                    'notes' => "Dispatched against Invoice #{$invoiceNumber}" . ($paidAmount > 0 ? " (Paid upfront: ₹" . number_format($paidAmount, 2) . ")" : ""),
                    'recorded_by' => !empty($validated['operator_name']) ? $validated['operator_name'] : ($request->user()?->name ?: 'POS Terminal'),
                    'created_at' => now(),
                    'updated_at' => now()
                ]);
            }

            // If order was converted, update distributor_orders record
            if ($distOrderId) {
                DB::table('distributor_orders')->where('id', $distOrderId)->update([
                    'status' => 'CONVERTED_TO_INVOICE',
                    'invoice_id' => $invoiceId,
                    'invoice_number' => $invoiceNumber,
                    'updated_at' => now()
                ]);
            }

            // 3. Insert line items & decrement stock
            foreach ($items as $item) {
                $variant = DB::table('product_pack_variants')->where('sku', $item['sku'])->first();
                $batchRow = DB::table('inventory_batches')
                    ->where('location_id', $locationId)
                    ->where('variant_id', $variant->id)
                    ->orderBy('updated_at', 'desc')
                    ->first();
                $batchNumber = $batchRow->batch_number ?? ($item['batch_number'] ?? null);

                DB::table('invoice_items')->insert([
                    'id' => (string) Str::uuid(),
                    'invoice_id' => $invoiceId,
                    'variant_id' => $variant->id,
                    'batch_number' => $batchNumber,
                    'quantity' => $item['qty'],
                    'unit_price' => $item['unit_price'],
                    'line_total' => $item['unit_price'] * $item['qty'],
                    'created_at' => now()
                ]);

                DB::table('inventory_batches')
                    ->where('location_id', $locationId)
                    ->where('variant_id', $variant->id)
                    ->decrement('available_stock', $item['qty']);
            }

            return response()->json([
                'success' => true,
                'message' => "Invoice #{$invoiceNumber} successfully created and stock decremented.",
                'invoice_number' => $invoiceNumber,
                'grand_total' => $grandTotal,
                'round_off' => $roundOff,
                'paid_amount' => round($paidAmount, 2),
                'credit_amount' => round($creditAmount, 2)
            ], 201);
        });
    }

    public function downloadPdf(Request $request, $id)
    {
        $query = DB::table('invoices')
            ->leftJoin('inventory_locations', 'invoices.location_id', '=', 'inventory_locations.id')
            ->select(
                'invoices.*',
                'inventory_locations.name as location_name',
                'inventory_locations.address as location_address',
                'inventory_locations.city as location_city',
                'inventory_locations.state as location_state',
                'inventory_locations.pincode as location_pincode',
                'inventory_locations.contact_phone as location_phone'
            );

        if (Str::isUuid($id)) {
            $query->where(function ($q) use ($id) {
                $q->where('invoices.id', $id)->orWhere('invoices.invoice_number', $id);
            });
        } else {
            $query->where('invoices.invoice_number', $id);
        }

        $invoice = $query->first();

        if (!$invoice) {
            return response()->json(['success' => false, 'message' => "Invoice '{$id}' not found."], 404);
        }

        $items = DB::table('invoice_items')
            ->join('product_pack_variants', 'invoice_items.variant_id', '=', 'product_pack_variants.id')
            ->join('products', 'product_pack_variants.product_id', '=', 'products.id')
            ->where('invoice_items.invoice_id', $invoice->id)
            ->select(
                'invoice_items.*',
                'products.name as product_name',
                'products.hsn_code',
                'product_pack_variants.pack_size',
                'product_pack_variants.sku'
            )
            ->get();

        // Company & Plant details dynamically retrieved from admin settings (DB) with .env/config fallback
        $companySettings = CompanySetting::getAllMerged();
        $companyName = $companySettings['name'] ?? 'AYUSH GREEN ENERGY';
        $brandName = $companySettings['brand'] ?? 'UltraBlue+ Diesel Exhaust Fluid (DEF)';
        $gstin = $companySettings['gstin'] ?? '21AABCU9603R1ZM';
        $cin = $companySettings['cin'] ?? 'U23209OR2026PTC048912';
        $phone = $companySettings['sales_hotline'] ?? ($companySettings['phone'] ?? ($invoice->location_phone ?: '+91 9853675971'));
        $email = $companySettings['email'] ?? 'ayush.greenenergy1@gmail.com';
        $website = trim((string) ($companySettings['portal_url'] ?? 'https://ultrablueplus.com'));
        $websiteDisplay = preg_replace('#^https?://#i', '', rtrim($website, '/'));
        $state = strtoupper($invoice->location_state ?: ($companySettings['state'] ?? 'ODISHA'));
        $stateCode = $companySettings['state_code'] ?? '21';
        $defaultHsn = $companySettings['default_hsn'] ?? '31021000';
        $manufacturerName = $companySettings['manufacturer'] ?? 'Ayush Green Energy';

        $dateFormatted = date('d M Y, g:i a', strtotime($invoice->created_at));
        $grandTotalFormatted = $this->formatINR($invoice->grand_total);
        $subtotalFormatted = $this->formatINR($invoice->subtotal);
        $taxableFormatted = $this->formatINR($invoice->taxable_amount);
        $cgstFormatted = $this->formatINR($invoice->cgst_amount);
        $sgstFormatted = $this->formatINR($invoice->sgst_amount);
        $discountVal = (float) $invoice->discount_amount;
        $discountFormatted = $this->formatINR($discountVal);
        $discountRowHtml = $discountVal > 0.001
            ? "
                                <tr>
                                    <td style=\"color: #16a34a; font-weight: bold;\">Counter Discount:</td>
                                    <td align=\"right\" style=\"color: #16a34a; font-weight: bold;\">- ₹ {$discountFormatted}</td>
                                </tr>"
            : '';

        // Calculate Round Off amount if present
        $rawTaxSum = floatval($invoice->taxable_amount) + floatval($invoice->cgst_amount) + floatval($invoice->sgst_amount);
        $roundOffVal = round(floatval($invoice->grand_total) - $rawTaxSum, 2);
        $roundOffHtml = '';
        if (abs($roundOffVal) > 0.001) {
            $sign = $roundOffVal >= 0 ? '+' : '-';
            $valFormatted = number_format(abs($roundOffVal), 2);
            $roundOffHtml = "
                                <tr>
                                    <td style=\"color: #64748b;\">Round Off:</td>
                                    <td align=\"right\"><strong>{$sign} ₹ {$valFormatted}</strong></td>
                                </tr>";
        }

        // Dynamically compute tax percentages from invoice amounts
        $taxableVal = floatval($invoice->taxable_amount);
        $cgstPercent = $taxableVal > 0 ? round((floatval($invoice->cgst_amount) / $taxableVal) * 100, 1) : 9;
        $sgstPercent = $taxableVal > 0 ? round((floatval($invoice->sgst_amount) / $taxableVal) * 100, 1) : 9;
        $amountInWords = $this->numberToWords(floatval($invoice->grand_total));

        // UltraBlue+ Brand Logo for PDF Header
        $ultraBlueLogoPath = public_path('images/ultrablue_brand_logo.png');
        if (!file_exists($ultraBlueLogoPath)) {
            $ultraBlueLogoPath = base_path('../frontend/public/images/ultrablue_brand_logo.png');
        }
        $ultraBlueLogoDataUri = file_exists($ultraBlueLogoPath) ? ('data:image/png;base64,' . base64_encode(file_get_contents($ultraBlueLogoPath))) : '';
        $ultraBlueLogoImgTag = $ultraBlueLogoDataUri ? "<img src=\"{$ultraBlueLogoDataUri}\" alt=\"UltraBlue+ Diesel Exhaust Fluid\" style=\"width: 100%; height: auto; display: block;\">" : "";

        // Recipient optional phone, vehicle number, GSTIN & billing address
        $customerNameVal = htmlspecialchars(trim((string) ($invoice->customer_name ?? 'Valued Customer')), ENT_QUOTES, 'UTF-8');
        $customerPhoneVal = !empty($invoice->customer_phone) ? htmlspecialchars(trim($invoice->customer_phone), ENT_QUOTES, 'UTF-8') : '';
        $rawCustomerVehicle = trim((string) ($invoice->customer_vehicle_number ?? ''));
        $customerVehicleVal = ($rawCustomerVehicle !== '' && !preg_match('/^(counter sale|direct counter sale)$/i', $rawCustomerVehicle))
            ? htmlspecialchars(strtoupper($rawCustomerVehicle), ENT_QUOTES, 'UTF-8')
            : '';
        $customerGstinVal = !empty($invoice->customer_gstin) ? htmlspecialchars(strtoupper(trim($invoice->customer_gstin)), ENT_QUOTES, 'UTF-8') : '';
        $customerAddressVal = !empty($invoice->customer_address) ? nl2br(htmlspecialchars(trim($invoice->customer_address), ENT_QUOTES, 'UTF-8')) : '';
        $recipientExtraRows = '';
        if ($customerPhoneVal !== '') {
            $recipientExtraRows .= "<tr><td style=\"color: #64748b;\">Mobile / Phone:</td><td><strong>{$customerPhoneVal}</strong></td></tr>";
        }
        if ($customerVehicleVal !== '') {
            $recipientExtraRows .= "<tr><td style=\"color: #64748b;\">Vehicle No:</td><td><strong style=\"font-family: monospace; color: #0056D2;\">{$customerVehicleVal}</strong></td></tr>";
        }
        if ($customerGstinVal !== '') {
            $recipientExtraRows .= "<tr><td style=\"color: #64748b;\">GSTIN:</td><td><strong style=\"font-family: monospace; color: #0056D2;\">{$customerGstinVal}</strong></td></tr>";
        }
        if ($customerAddressVal !== '') {
            $recipientExtraRows .= "<tr><td style=\"color: #64748b; vertical-align: top;\">Billing Address:</td><td><strong>{$customerAddressVal}</strong></td></tr>";
        }

        // Transporter Details (optional)
        $transporterNameVal = !empty($invoice->transporter_name) ? htmlspecialchars(trim($invoice->transporter_name), ENT_QUOTES, 'UTF-8') : '';
        $rawVehicle = trim((string) ($invoice->vehicle_number ?? ''));
        $vehicleVal = ($rawVehicle !== '' && !preg_match('/^(counter sale|direct counter sale)$/i', $rawVehicle))
            ? htmlspecialchars(strtoupper($rawVehicle), ENT_QUOTES, 'UTF-8')
            : '';
        $driverNumberVal = !empty($invoice->driver_number) ? htmlspecialchars(trim($invoice->driver_number), ENT_QUOTES, 'UTF-8') : '';

        $hasTransporter = ($transporterNameVal !== '' || $vehicleVal !== '' || $driverNumberVal !== '');

        // Shipping Details (optional)
        $shippingNameVal = !empty($invoice->shipping_name) ? htmlspecialchars(trim($invoice->shipping_name), ENT_QUOTES, 'UTF-8') : '';
        $shippingGstinVal = !empty($invoice->shipping_gstin) ? htmlspecialchars(strtoupper(trim($invoice->shipping_gstin)), ENT_QUOTES, 'UTF-8') : '';
        $shippingPhoneVal = !empty($invoice->shipping_phone) ? htmlspecialchars(trim($invoice->shipping_phone), ENT_QUOTES, 'UTF-8') : '';
        $shippingAddressVal = !empty($invoice->shipping_address) ? nl2br(htmlspecialchars(trim($invoice->shipping_address), ENT_QUOTES, 'UTF-8')) : '';

        $hasShipping = ($shippingNameVal !== '' || $shippingGstinVal !== '' || $shippingPhoneVal !== '' || $shippingAddressVal !== '');

        // Match Invoice & Dispensing Info / Billed To column proportions (38% / 62% side-by-side, 19% / 81% full-width)
        $metaLabelWidth = ($hasTransporter && $hasShipping) ? '38%' : '19%';
        $metaValueWidth = ($hasTransporter && $hasShipping) ? '62%' : '81%';

        $transporterRows = '';
        if ($transporterNameVal !== '') {
            $transporterRows .= "<tr><td width=\"{$metaLabelWidth}\" style=\"color: #64748b;\">Transporter Name:</td><td width=\"{$metaValueWidth}\"><strong>{$transporterNameVal}</strong></td></tr>";
        }
        if ($vehicleVal !== '') {
            $transporterRows .= "<tr><td width=\"{$metaLabelWidth}\" style=\"color: #64748b;\">Vehicle Number:</td><td width=\"{$metaValueWidth}\"><strong style=\"color: #0056D2; font-family: monospace;\">{$vehicleVal}</strong></td></tr>";
        }
        if ($driverNumberVal !== '') {
            $transporterRows .= "<tr><td width=\"{$metaLabelWidth}\" style=\"color: #64748b;\">Driver Number:</td><td width=\"{$metaValueWidth}\"><strong>{$driverNumberVal}</strong></td></tr>";
        }

        $shippingRows = '';
        if ($shippingNameVal !== '') {
            $shippingRows .= "<tr><td width=\"{$metaLabelWidth}\" style=\"color: #64748b;\">Name:</td><td width=\"{$metaValueWidth}\"><strong>{$shippingNameVal}</strong></td></tr>";
        }
        if ($shippingGstinVal !== '') {
            $shippingRows .= "<tr><td width=\"{$metaLabelWidth}\" style=\"color: #64748b;\">GSTIN:</td><td width=\"{$metaValueWidth}\"><strong style=\"font-family: monospace; color: #0056D2;\">{$shippingGstinVal}</strong></td></tr>";
        }
        if ($shippingPhoneVal !== '') {
            $shippingRows .= "<tr><td width=\"{$metaLabelWidth}\" style=\"color: #64748b;\">Phone No:</td><td width=\"{$metaValueWidth}\"><strong>{$shippingPhoneVal}</strong></td></tr>";
        }
        if ($shippingAddressVal !== '') {
            $shippingRows .= "<tr><td width=\"{$metaLabelWidth}\" style=\"color: #64748b; vertical-align: top;\">Shipping Address:</td><td width=\"{$metaValueWidth}\"><strong>{$shippingAddressVal}</strong></td></tr>";
        }

        $extraMetaSectionHtml = '';
        if ($transporterRows !== '' || $shippingRows !== '') {
            $transporterCell = $transporterRows !== '' ? "
                        <td width=\"" . ($shippingRows !== '' ? '49%' : '100%') . "\" class=\"info-box\">
                            <div class=\"box-title\">Transporter Details</div>
                            <table style=\"font-size: 9.5px;\">
                                {$transporterRows}
                            </table>
                        </td>" : '';
            $shippingCell = $shippingRows !== '' ? "
                        <td width=\"" . ($transporterRows !== '' ? '49%' : '100%') . "\" class=\"info-box\">
                            <div class=\"box-title\">Shipping Details</div>
                            <table style=\"font-size: 9.5px;\">
                                {$shippingRows}
                            </table>
                        </td>" : '';
            $spacerCell = ($transporterRows !== '' && $shippingRows !== '') ? '<td width="2%"></td>' : '';
            $extraMetaSectionHtml = "
                <table style=\"margin-top: 8px;\">
                    <tr>
                        {$transporterCell}
                        {$spacerCell}
                        {$shippingCell}
                    </tr>
                </table>";
        }

        $refStripVehicleHtml = $vehicleVal !== ''
            ? "<td align=\"right\"><strong>Vehicle:</strong> {$vehicleVal}</td>"
            : '';

        // Ayush Green Energy Logo for PDF Slip
        $logoPath = public_path('images/ayush_green_energy_logo.jpg');
        if (!file_exists($logoPath)) {
            $logoPath = base_path('../frontend/public/images/ayush_green_energy_logo.jpg');
        }
        $logoDataUri = file_exists($logoPath) ? ('data:image/jpeg;base64,' . base64_encode(file_get_contents($logoPath))) : '';
        $logoImgTag = $logoDataUri ? "<img src=\"{$logoDataUri}\" alt=\"Ayush Green Energy\" style=\"width: 62px; height: auto; display: block;\">" : "";

        // Admin-configured Invoice Footer Banner (Advertisement) with size & alignment
        $footerImageRaw = trim((string) ($companySettings['invoice_footer_image'] ?? ''));
        $footerWidthPct = max(20, min(100, (int) ($companySettings['invoice_footer_width'] ?? 100)));
        $footerHeightPx = max(40, min(240, (int) ($companySettings['invoice_footer_height'] ?? 120)));
        $footerAlignRaw = strtolower(trim((string) ($companySettings['invoice_footer_align'] ?? 'center')));
        $footerAlign = in_array($footerAlignRaw, ['left', 'center', 'right'], true) ? $footerAlignRaw : 'center';
        $footerMargin = $footerAlign === 'left'
            ? '0 auto 0 0'
            : ($footerAlign === 'right' ? '0 0 0 auto' : '0 auto');
        $footerBannerHtml = '';
        if (!empty($footerImageRaw)) {
            $footerImgSrc = $footerImageRaw;
            if (strpos($footerImageRaw, '/api/products/image/') !== false) {
                $cleanFooterFile = basename(parse_url($footerImageRaw, PHP_URL_PATH) ?: $footerImageRaw);
                $localFooterPath = public_path('uploads/products/' . $cleanFooterFile);
                if (!file_exists($localFooterPath)) {
                    $localFooterPath = storage_path('app/public/products/' . $cleanFooterFile);
                }
                if (file_exists($localFooterPath)) {
                    $mime = mime_content_type($localFooterPath) ?: 'image/jpeg';
                    $footerImgSrc = 'data:' . $mime . ';base64,' . base64_encode(file_get_contents($localFooterPath));
                }
            }
            $footerBannerHtml = "
                <div class=\"promo-banner\" style=\"text-align: {$footerAlign};\">
                    <img src=\"{$footerImgSrc}\" alt=\"Promotional Banner\" style=\"width: {$footerWidthPct}%; max-width: 100%; height: auto; max-height: {$footerHeightPx}px; display: block; margin: {$footerMargin}; border-radius: 6px;\">
                </div>";
        }

        // Format Round Off color to match Print view
        if (abs($roundOffVal) > 0.001) {
            $sign = $roundOffVal >= 0 ? '+' : '-';
            $roundOffColor = $roundOffVal >= 0 ? '#16a34a' : '#d97706';
            $valFormatted = number_format(abs($roundOffVal), 2);
            $roundOffHtml = "
                                <tr>
                                    <td style=\"color: #64748b;\">Round Off:</td>
                                    <td align=\"right\"><strong style=\"color: {$roundOffColor};\">{$sign} ₹ {$valFormatted}</strong></td>
                                </tr>";
        }

        $itemsHtml = '';
        $sno = 1;
        foreach ($items as $item) {
            $hsn = $item->hsn_code ?: $defaultHsn;
            $qty = $item->quantity;
            $unitPrice = $this->formatINR($item->unit_price);
            $lineTotal = $this->formatINR($item->line_total);
            $bg = $sno % 2 === 0 ? '#f8fafc' : '#ffffff';
            $itemsHtml .= "
                <tr style='background-color: {$bg};'>
                    <td style='text-align: left; padding: 9px 10px; border-bottom: 1px solid #e2e8f0; color: #64748b;'>{$sno}</td>
                    <td style='padding: 9px 10px; border-bottom: 1px solid #e2e8f0;'>
                        <strong style='color: #0f172a; font-size: 10.5px;'>{$item->product_name}</strong>
                    </td>
                    <td style='text-align: center; padding: 9px 10px; border-bottom: 1px solid #e2e8f0; font-family: monospace; font-size: 9.5px; font-weight: bold;'>{$hsn}</td>
                    <td style='text-align: center; padding: 9px 10px; border-bottom: 1px solid #e2e8f0; font-weight: bold; color: #0369a1;'>{$qty}</td>
                    <td style='text-align: right; padding: 9px 10px; border-bottom: 1px solid #e2e8f0;'>₹ {$unitPrice}</td>
                    <td style='text-align: right; padding: 9px 10px; border-bottom: 1px solid #e2e8f0; font-weight: bold;'>₹ {$lineTotal}</td>
                </tr>
            ";
            $sno++;
        }

        if (empty($itemsHtml)) {
            $fallbackProduct = DB::table('products')->value('name') ?: $brandName;
            $itemsHtml = "
                <tr style='background-color: #ffffff;'>
                    <td style='text-align: center; padding: 7px 8px; border-bottom: 1px solid #e2e8f0;'>1</td>
                    <td style='padding: 7px 8px; border-bottom: 1px solid #e2e8f0;'>
                        <strong style='color: #0f172a;'>{$fallbackProduct}</strong>
                        <div style='font-size: 9.5px; color: #0284c7;'>Wholesale B2B Allocation</div>
                    </td>
                    <td style='text-align: center; padding: 7px 8px; border-bottom: 1px solid #e2e8f0; font-family: monospace;'>{$defaultHsn}</td>
                    <td style='text-align: center; padding: 7px 8px; border-bottom: 1px solid #e2e8f0; font-weight: bold; color: #0369a1;'>1</td>
                    <td style='text-align: right; padding: 7px 8px; border-bottom: 1px solid #e2e8f0;'>₹ {$taxableFormatted}</td>
                    <td style='text-align: right; padding: 7px 8px; border-bottom: 1px solid #e2e8f0; font-weight: bold;'>₹ {$taxableFormatted}</td>
                </tr>
            ";
        }

        // Terms & Conditions dynamically rendered from admin settings / config
        $terms = !empty($companySettings['terms']) && is_array($companySettings['terms'])
            ? $companySettings['terms']
            : [
                'Manufactured strictly adhering to ISO 22241-1 & BIS specifications.',
                'Keep sealed and store between -11°C and 30°C away from direct sunlight.',
                'Electronic GST invoice generated under Section 31 of CGST Act.'
            ];
        $termsHtml = '';
        foreach ($terms as $idx => $term) {
            $num = $idx + 1;
            $termsHtml .= "{$num}. {$term}<br>";
        }

        $websiteRowHtml = $websiteDisplay !== '' ? "<div><span style=\"color: #64748b;\">Website:</span> " . htmlspecialchars($websiteDisplay, ENT_QUOTES, 'UTF-8') . "</div>" : '';

        // Clean, standard A4 printable and Dompdf-compatible HTML document (matching web Print layout)
        $html = <<<HTML
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>{$invoice->invoice_number}</title>
    <style>
        @page {
            size: a4 portrait;
            margin: 18pt 20pt 44pt 20pt;
        }
        body {
            background-color: #ffffff;
            color: #0f172a;
            font-family: 'DejaVu Sans', sans-serif;
            font-size: 9.5px;
            line-height: 1.45;
            margin: 0;
            padding: 0;
        }
        table {
            width: 100%;
            border-collapse: collapse;
            table-layout: fixed;
            margin: 0;
            padding: 0;
        }
        td, th {
            word-wrap: break-word;
            overflow-wrap: break-word;
        }
        .main-cell {
            padding: 0;
        }
        .brand-title {
            font-size: 12px;
            font-weight: bold;
            color: #15803d;
            line-height: 1.25;
            margin-top: 4px;
        }
        .statutory-box {
            background-color: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 6px;
            padding: 8px 12px;
            text-align: right;
            font-size: 9px;
            color: #334155;
            line-height: 1.5;
        }
        .band-table {
            background-color: #0056D2;
            color: #ffffff;
            font-weight: bold;
            font-size: 10.5px;
            margin: 8px 0 6px 0;
            border-radius: 4px;
        }
        .band-table td {
            padding: 6px 12px;
            color: #ffffff;
            vertical-align: middle;
        }
        .origin-pill {
            display: inline-block;
            background-color: #ffffff;
            color: #0056D2;
            font-size: 8.5px;
            font-weight: bold;
            padding: 2px 10px;
            border-radius: 12px;
            letter-spacing: 0.02em;
        }
        .ref-strip {
            background-color: #f1f5f9;
            border: 1px solid #cbd5e1;
            border-radius: 4px;
            margin-bottom: 8px;
            font-size: 8.5px;
            color: #334155;
        }
        .ref-strip td {
            padding: 4px 10px;
        }
        .info-box {
            background-color: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 5px;
            padding: 7px 10px;
            font-size: 8.5px;
            vertical-align: top;
            line-height: 1.4;
        }
        .box-title {
            font-size: 8.5px;
            font-weight: bold;
            color: #0056D2;
            text-transform: uppercase;
            border-bottom: 1px solid #e2e8f0;
            padding-bottom: 3px;
            margin-bottom: 4px;
        }
        .items-table {
            margin: 10px 0;
            border: 1px solid #cbd5e1;
        }
        .items-table thead {
            display: table-header-group;
        }
        .items-table tr {
            page-break-inside: avoid;
        }
        .items-table th {
            background-color: #0056D2;
            color: #ffffff;
            font-size: 8.5px;
            font-weight: bold;
            text-transform: uppercase;
            padding: 7px 9px;
            border: none;
        }
        .items-table td {
            padding: 7px 9px;
            border-bottom: 1px solid #e2e8f0;
            font-size: 9px;
        }
        .summary-block {
            page-break-inside: avoid;
            margin-top: 10px;
            border-top: 1px solid #cbd5e1;
            padding-top: 8px;
        }
        .summary-table td {
            padding: 3.5px 0;
            font-size: 9.5px;
        }
        .grand-total-table {
            background-color: #0056D2;
            color: #ffffff;
            font-weight: bold;
            font-size: 13px;
            margin-top: 9px;
            border-radius: 6px;
        }
        .grand-total-table td {
            padding: 10px 14px;
            color: #ffffff;
        }
        .footer-table {
            page-break-inside: avoid;
            margin-top: 12px;
            border-top: 1.5px solid #0056D2;
            padding-top: 7px;
        }
        .footer-table td {
            vertical-align: bottom;
            font-size: 8.5px;
            color: #64748b;
        }
        .promo-banner {
            page-break-inside: avoid;
            margin-top: 12px;
            border-top: 1px dashed #cbd5e1;
            padding-top: 8px;
        }
        .promo-banner img {
            height: auto;
            display: block;
            border-radius: 6px;
        }
        .page-footer {
            position: fixed;
            bottom: -30pt;
            left: 0;
            right: 0;
            height: 22pt;
            border-top: 1.5px solid #0056D2;
            padding-top: 5pt;
            font-size: 8px;
            color: #475569;
        }
    </style>
</head>
<body>
    <!-- Fixed bottom footer shown on every PDF page (matches Print view) -->
    <div class="page-footer">
        <table>
            <tr>
                <td width="53%" align="left"><strong style="color: #0056D2;">{$companyName}</strong> &bull; GSTIN: {$gstin} &bull; ISO 22241 &amp; IS 17042 Certified</td>
                <td width="27%" align="center">Subject to Odisha Jurisdiction &bull; E. &amp; O.E.</td>
                <td width="20%" align="right"><strong style="color: #0056D2;">Invoice #{$invoice->invoice_number}</strong></td>
            </tr>
        </table>
    </div>

        <!-- Single-Row Official Company Header: Left 49% Logo (aligned with Invoice Info) | Right GST Details -->
        <table style="border-bottom: 2px solid #0056D2; padding-bottom: 6px;">
                    <tr>
                        <td width="49%" style="vertical-align: middle; text-align: left; padding: 0;">
                            {$ultraBlueLogoImgTag}
                            <div class="brand-title">{$companyName}</div>
                        </td>
                        <td width="2%"></td>
                        <td width="49%" align="right" style="vertical-align: middle; padding: 0;">
                            <div class="statutory-box" style="display: inline-block; min-width: 205px;">
                                <div><span style="color: #64748b;">GSTIN:</span> <strong style="font-family: monospace; color: #0056D2; font-size: 9.5px;">{$gstin}</strong></div>
                                <div style="margin-top: 2px;"><span style="color: #64748b;">Helpline:</span> {$phone}</div>
                                <div><span style="color: #64748b;">Email:</span> {$email}</div>
                                {$websiteRowHtml}
                            </div>
                        </td>
                    </tr>
                </table>

                <!-- Banner -->
                <table class="band-table">
                    <tr>
                        <td width="64%" align="left" style="color: #ffffff; font-weight: bold; letter-spacing: 0.04em;">TAX INVOICE &amp; DISPENSING SLIP</td>
                        <td width="36%" align="right"><span class="origin-pill">&#10003; ORIGINAL FOR RECIPIENT</span></td>
                    </tr>
                </table>

                <!-- Compact Reference Strip (matches Print view) -->
                <table class="ref-strip">
                    <tr>
                        <td align="left"><strong>Invoice No:</strong> <span style="color: #0056D2; font-family: monospace; font-weight: bold;">{$invoice->invoice_number}</span></td>
                        <td align="center"><strong>Date:</strong> {$dateFormatted}</td>
                        <td align="right"><strong>Customer:</strong> {$customerNameVal}</td>
                        {$refStripVehicleHtml}
                    </tr>
                </table>

                <!-- Metadata Boxes -->
                <table>
                    <tr>
                        <td width="49%" class="info-box">
                            <div class="box-title">Invoice &amp; Dispensing Info</div>
                            <table style="font-size: 8.5px;">
                                <tr><td width="38%" style="color: #64748b;">Invoice No:</td><td width="62%"><strong style="color: #0056D2; font-family: monospace;">{$invoice->invoice_number}</strong></td></tr>
                                <tr><td style="color: #64748b;">Date &amp; Time:</td><td><strong>{$dateFormatted}</strong></td></tr>
                                <tr><td style="color: #64748b;">Depot / Hub:</td><td><strong>{$invoice->location_name}</strong></td></tr>
                                <tr><td style="color: #64748b;">GSTIN:</td><td><strong style="font-family: monospace; color: #0056D2;">{$gstin}</strong></td></tr>
                                <tr><td style="color: #64748b; vertical-align: top;">Address:</td><td><strong>Basudevpur, Bhadrak, Odisha, 756125</strong></td></tr>
                            </table>
                        </td>
                        <td width="2%"></td>
                        <td width="49%" class="info-box">
                            <div class="box-title">Billed To / Recipient Details</div>
                            <table style="font-size: 8.5px;">
                                <tr><td width="38%" style="color: #64748b;">Customer Name:</td><td width="62%"><strong style="color: #0f172a;">{$customerNameVal}</strong></td></tr>
                                {$recipientExtraRows}
                                <tr><td style="color: #64748b;">Payment Mode:</td><td><strong style="color: #059669;">{$invoice->payment_method}</strong></td></tr>
                                <tr><td style="color: #64748b;">Payment Status:</td><td><span style="display: inline-block; background-color: #dcfce7; color: #166534; font-weight: bold; font-size: 8px; padding: 1px 6px; border-radius: 3px;">{$invoice->payment_status}</span></td></tr>
                            </table>
                        </td>
                    </tr>
                </table>
                {$extraMetaSectionHtml}

                <!-- Itemized Line Items Table -->
                <table class="items-table">
                    <thead>
                        <tr>
                            <th width="5%" style="text-align: left;">#</th>
                            <th width="42%" style="text-align: left;">Description of Goods / Packaging</th>
                            <th width="13%" style="text-align: center;">HSN Code</th>
                            <th width="8%" style="text-align: center;">Qty</th>
                            <th width="16%" style="text-align: right;">Rate/Unit (₹)</th>
                            <th width="16%" style="text-align: right;">Total Value (₹)</th>
                        </tr>
                    </thead>
                    <tbody>
                        {$itemsHtml}
                    </tbody>
                </table>

                <!-- Bottom Summary & Totals -->
                <div class="summary-block">
                    <table>
                        <tr>
                            <td width="51%" style="vertical-align: top; padding-right: 14px;">
                                <div style="font-size: 8.5px; color: #64748b; margin-bottom: 4px;">Invoice Amount (in words):</div>
                                <div style="font-size: 8.5px; font-weight: bold; color: #0f172a; background-color: #f8fafc; padding: 7px 9px; border-radius: 5px; border: 1px solid #e2e8f0;">
                                    {$amountInWords}
                                </div>

                                <div style="margin-top: 10px; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 5px; padding: 7px 10px;">
                                    <table style="width: 100%; border: none; margin: 0;">
                                        <tr>
                                            <td width="24%" style="vertical-align: middle; padding: 0;">
                                                {$logoImgTag}
                                            </td>
                                            <td width="76%" style="vertical-align: middle; padding-left: 8px; font-size: 8px; color: #475569; line-height: 1.4;">
                                                <strong style="color: #15803d; font-size: 9px; display: block; margin-bottom: 2px;">{$manufacturerName}</strong>
                                                Manufacturer of Genuine DEF &bull; ISO 22241 &amp; BIS Certified AUS 32 Fleet Solution
                                            </td>
                                        </tr>
                                    </table>
                                </div>
                            </td>
                            <td width="49%" style="vertical-align: top; padding-left: 6px;">
                                <table class="summary-table">
                                    <tr>
                                        <td width="62%" style="color: #64748b;">Gross Subtotal:</td>
                                        <td width="38%" align="right"><strong>₹ {$subtotalFormatted}</strong></td>
                                    </tr>
                                    {$discountRowHtml}
                                    <tr style="border-top: 1px dashed #e2e8f0;">
                                        <td style="color: #64748b; padding-top: 3px;">Total Taxable Value:</td>
                                        <td align="right" style="padding-top: 3px;"><strong>₹ {$taxableFormatted}</strong></td>
                                    </tr>
                                    <tr>
                                        <td style="color: #64748b;">Central GST (CGST @ {$cgstPercent}%):</td>
                                        <td align="right"><strong>₹ {$cgstFormatted}</strong></td>
                                    </tr>
                                    <tr>
                                        <td style="color: #64748b;">State GST (SGST @ {$sgstPercent}%):</td>
                                        <td align="right"><strong>₹ {$sgstFormatted}</strong></td>
                                    </tr>
                                    {$roundOffHtml}
                                </table>

                                <table class="grand-total-table">
                                    <tr>
                                        <td width="56%" style="color: #ffffff; text-transform: uppercase; font-size: 9px;">Grand Total (INR):</td>
                                        <td width="44%" align="right" style="color: #ffffff; font-size: 12.5px;">₹ {$grandTotalFormatted}</td>
                                    </tr>
                                </table>
                            </td>
                        </tr>
                    </table>
                </div>

                <!-- Signatory & Declarations -->
                <table class="footer-table">
                    <tr>
                        <td width="64%" style="padding-right: 12px;">
                            <strong>Statutory Declaration:</strong> We declare that this invoice shows actual price of the goods described and all particulars are true and correct.<br>
                            <span style="color: #0056D2; font-weight: bold;">This is a computer-generated tax invoice verified by {$companyName} billing engine.</span>
                        </td>
                        <td width="36%" align="right">
                            <div style="font-weight: bold; color: #0056D2; font-size: 9.5px;">{$invoice->operator_name}</div>
                            <div style="font-size: 7.5px; color: #64748b; margin-top: 1px;">Billing Executive &bull; {$companyName}</div>
                            <div style="margin-top: 14px; border-top: 1px solid #94a3b8; padding-top: 2px; font-size: 7.5px; color: #475569;">
                                Authorized Signatory
                            </div>
                        </td>
                    </tr>
                </table>
                {$footerBannerHtml}
</body>
</html>
HTML;

        // If client specifically requests format=html, return pure HTML for browser view/print
        if ($request->query('format') === 'html') {
            return response($html)->header('Content-Type', 'text/html; charset=UTF-8');
        }

        // Otherwise generate real A4 PDF via Dompdf with DejaVu Sans (native Rupee ₹ support)
        try {
            $options = new \Dompdf\Options();
            $options->set('isRemoteEnabled', true);
            $options->set('defaultFont', 'DejaVu Sans');
            $options->set('dpi', 96);

            $dompdf = new \Dompdf\Dompdf($options);
            $dompdf->loadHtml($html, 'UTF-8');
            $dompdf->setPaper('a4', 'portrait');
            $dompdf->render();

            // Render "Page X of Y" at the bottom-right corner to match Print view
            $canvas = $dompdf->getCanvas();
            $font = $dompdf->getFontMetrics()->getFont('DejaVu Sans', 'bold');
            $pageWidth = $canvas->get_width();
            $pageHeight = $canvas->get_height();
            $canvas->page_text(
                $pageWidth - 72,
                $pageHeight - 16,
                'Page {PAGE_NUM} of {PAGE_COUNT}',
                $font,
                8,
                [0, 86 / 255, 210 / 255]
            );

            $filename = "{$invoice->invoice_number}.pdf";
            $disposition = $request->query('inline') ? 'inline' : 'attachment';

            return response($dompdf->output(), 200, [
                'Content-Type' => 'application/pdf',
                'Content-Disposition' => "{$disposition}; filename=\"{$filename}\"",
                'Cache-Control' => 'no-cache, no-store, must-revalidate',
                'Pragma' => 'no-cache',
                'Expires' => '0',
            ]);
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::error('Invoice PDF generation failed: ' . $e->getMessage(), [
                'invoice_id' => $id,
            ]);
            // Fallback to HTML if PDF engine encountered an unexpected error
            return response($html)->header('Content-Type', 'text/html; charset=UTF-8');
        }
    }

    private function formatINR($num)
    {
        $val = (float) $num;
        $isNegative = $val < 0;
        $val = abs($val);
        $formatted = number_format($val, 2, '.', '');
        [$intPart, $decPart] = explode('.', $formatted);
        if (strlen($intPart) > 3) {
            $lastThree = substr($intPart, -3);
            $rest = substr($intPart, 0, -3);
            $rest = preg_replace('/\B(?=(\d{2})+(?!\d))/', ',', $rest);
            $intPart = $rest . ',' . $lastThree;
        }
        return ($isNegative ? '-' : '') . $intPart . '.' . $decPart;
    }

    private function numberToWords($num)
    {
        $no = floor($num);
        $decimal = round($num - $no, 2) * 100;
        $words = [
            0 => '',
            1 => 'One',
            2 => 'Two',
            3 => 'Three',
            4 => 'Four',
            5 => 'Five',
            6 => 'Six',
            7 => 'Seven',
            8 => 'Eight',
            9 => 'Nine',
            10 => 'Ten',
            11 => 'Eleven',
            12 => 'Twelve',
            13 => 'Thirteen',
            14 => 'Fourteen',
            15 => 'Fifteen',
            16 => 'Sixteen',
            17 => 'Seventeen',
            18 => 'Eighteen',
            19 => 'Nineteen',
            20 => 'Twenty',
            30 => 'Thirty',
            40 => 'Forty',
            50 => 'Fifty',
            60 => 'Sixty',
            70 => 'Seventy',
            80 => 'Eighty',
            90 => 'Ninety'
        ];
        $digits = ['', 'Hundred', 'Thousand', 'Lakh', 'Crore'];

        $str = [];
        $digits_length = strlen((string) $no);
        $i = 0;
        while ($i < $digits_length) {
            $divider = ($i == 2) ? 10 : 100;
            $number = floor($no % $divider);
            $no = floor($no / $divider);
            $i += ($divider == 10) ? 1 : 2;
            if ($number) {
                $counter = count($str);
                $hundred = ($counter == 1 && !empty($str[0])) ? ' and ' : null;
                $str[] = ($number < 21) ? $words[$number] . ' ' . $digits[$counter] . ' ' . $hundred
                    : $words[floor($number / 10) * 10] . ' ' . $words[$number % 10] . ' ' . $digits[$counter] . ' ' . $hundred;
            } else {
                $str[] = null;
            }
        }
        $rupees = implode('', array_reverse(array_filter($str)));
        $paise = ($decimal > 0 && isset($words[$decimal])) ? ' and ' . $words[$decimal] . ' Paise' : '';
        return ($rupees ? trim($rupees) : 'Zero') . ' Rupees' . $paise . ' Only';
    }
}
