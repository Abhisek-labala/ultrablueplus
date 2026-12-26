<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CompanySetting;
use App\Models\User;
use App\Services\JwtService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class VendorEntryController extends Controller
{
    /**
     * Resolve authenticated Vendor (or allow Admin to filter by vendor_user_id).
     */
    private function resolveAuthUser(Request $request): ?User
    {
        $authHeader = $request->header('Authorization');
        if ($authHeader && preg_match('/Bearer\s(\S+)/', $authHeader, $matches)) {
            $payload = JwtService::validateToken($matches[1]);
            if ($payload && !empty($payload['sub'])) {
                return User::find($payload['sub']);
            }
        }
        return null;
    }

    private function resolveVendorForWrite(Request $request): array
    {
        $authUser = $this->resolveAuthUser($request);
        if (!$authUser) {
            return ['error' => response()->json(['success' => false, 'message' => 'Authentication required.'], 401)];
        }
        if ($authUser->role === User::ROLE_VENDOR) {
            return ['vendor' => $authUser];
        }
        if ($authUser->role === User::ROLE_ADMIN && $request->filled('vendor_user_id')) {
            $target = User::where('id', $request->input('vendor_user_id'))
                ->where('role', User::ROLE_VENDOR)
                ->first();
            if (!$target) {
                return ['error' => response()->json(['success' => false, 'message' => 'Target vendor not found.'], 404)];
            }
            return ['vendor' => $target];
        }
        return ['error' => response()->json(['success' => false, 'message' => 'Vendor authentication required.'], 403)];
    }

    private function resolveReadScope(Request $request): array
    {
        $authUser = $this->resolveAuthUser($request);
        if (!$authUser) {
            return ['error' => response()->json(['success' => false, 'message' => 'Authentication required.'], 401)];
        }
        if ($authUser->role === User::ROLE_VENDOR) {
            // Strict tenant isolation: Vendors can ONLY ever access their own data
            return ['vendor_user_id' => $authUser->id, 'is_admin' => false];
        }
        if ($authUser->role === User::ROLE_ADMIN) {
            return [
                'vendor_user_id' => $request->filled('vendor_user_id') ? $request->input('vendor_user_id') : null,
                'is_admin' => true,
            ];
        }
        return ['error' => response()->json(['success' => false, 'message' => 'Access denied.'], 403)];
    }

    /**
     * Calculate GST-inclusive/exclusive line totals and rounding consistently with InvoiceController.
     */
    private function calculateTotals(array $items, float $requestedDiscount = 0): array
    {
        $rawSubtotal = 0;
        $resolvedVariants = [];

        foreach ($items as $item) {
            $variant = DB::table('product_pack_variants')->where('sku', $item['sku'])->first();
            if (!$variant && Str::isUuid($item['sku'])) {
                $variant = DB::table('product_pack_variants')
                    ->where('id', $item['sku'])
                    ->orWhere('product_id', $item['sku'])
                    ->first();
            }
            if (!$variant) {
                return ['error' => "SKU {$item['sku']} not found."];
            }
            $resolvedVariants[$item['sku']] = $variant;
            $rawSubtotal += ($item['unit_price'] * $item['qty']);
        }

        $finalDiscount = min($rawSubtotal, max(0, $requestedDiscount));
        $discountRatio = $rawSubtotal > 0 ? ($finalDiscount / $rawSubtotal) : 0;

        $totalTaxable = 0;
        $totalCgst = 0;
        $totalSgst = 0;
        $grandTotal = 0;

        foreach ($items as $item) {
            $rawAmount = $item['unit_price'] * $item['qty'];
            $lineDiscount = $rawAmount * $discountRatio;
            $lineNet = max(0, $rawAmount - $lineDiscount);

            $productInfo = DB::table('product_pack_variants')
                ->join('products', 'product_pack_variants.product_id', '=', 'products.id')
                ->where('product_pack_variants.sku', $item['sku'])
                ->select('products.gst_rate', 'products.is_gst_inclusive')
                ->first();

            $gstRate = ($productInfo && isset($productInfo->gst_rate))
                ? floatval($productInfo->gst_rate)
                : floatval(CompanySetting::getValue('default_gst_rate', 18.00));
            $isInclusive = ($productInfo && isset($productInfo->is_gst_inclusive))
                ? (bool) $productInfo->is_gst_inclusive
                : true;

            if ($isInclusive) {
                $lineTaxable = $lineNet / (1 + ($gstRate / 100));
                $lineGst = $lineNet - $lineTaxable;
                $lineFinalTotal = $lineNet;
            } else {
                $lineTaxable = $lineNet;
                $lineGst = $lineNet * ($gstRate / 100);
                $lineFinalTotal = $lineTaxable + $lineGst;
            }

            $totalTaxable += $lineTaxable;
            $totalCgst += ($lineGst / 2);
            $totalSgst += ($lineGst / 2);
            $grandTotal += $lineFinalTotal;
        }

        return [
            'variants' => $resolvedVariants,
            'subtotal' => round($rawSubtotal, 2),
            'discount_amount' => round($finalDiscount, 2),
            'taxable_amount' => round($totalTaxable, 2),
            'cgst_amount' => round($totalCgst, 2),
            'sgst_amount' => round($totalSgst, 2),
            'grand_total' => round($grandTotal),
        ];
    }

    private function generateSequentialNumber(string $table, string $column, string $prefixBase): string
    {
        $year = date('y');
        $prefix = "{$prefixBase}-{$year}-";

        $latest = DB::table($table)
            ->where($column, 'LIKE', "{$prefix}%")
            ->orderByRaw("LENGTH({$column}) DESC, {$column} DESC")
            ->lockForUpdate()
            ->value($column);

        $nextIndex = 1;
        if ($latest && preg_match('/^' . preg_quote($prefixBase, '/') . '-\d{2}-(\d+)$/', $latest, $matches)) {
            $nextIndex = ((int) $matches[1]) + 1;
        }

        return $prefix . str_pad((string) $nextIndex, 7, '0', STR_PAD_LEFT);
    }

    /**
     * Get Per-Vendor Inventory (Strictly isolated per vendor).
     */
    public function indexInventory(Request $request)
    {
        $scope = $this->resolveReadScope($request);
        if (!empty($scope['error'])) {
            return $scope['error'];
        }

        $query = DB::table('vendor_inventories')
            ->join('product_pack_variants', 'vendor_inventories.variant_id', '=', 'product_pack_variants.id')
            ->join('products', 'product_pack_variants.product_id', '=', 'products.id')
            ->select(
                'vendor_inventories.id',
                'vendor_inventories.vendor_user_id',
                'vendor_inventories.variant_id',
                'product_pack_variants.product_id',
                'product_pack_variants.sku',
                'products.name as product_name',
                'product_pack_variants.pack_size',
                'vendor_inventories.purchased_qty',
                'vendor_inventories.sold_qty',
                'vendor_inventories.available_qty',
                'vendor_inventories.updated_at'
            );

        if (!empty($scope['vendor_user_id'])) {
            $query->where('vendor_inventories.vendor_user_id', $scope['vendor_user_id']);
        }

        $inventory = $query->orderBy('products.name')->get();

        return response()->json(['success' => true, 'data' => $inventory]);
    }

    /**
     * List Vendor Purchase Entries.
     */
    public function indexPurchases(Request $request)
    {
        $scope = $this->resolveReadScope($request);
        if (!empty($scope['error'])) {
            return $scope['error'];
        }

        $query = DB::table('vendor_purchases');
        if (!empty($scope['vendor_user_id'])) {
            $query->where('vendor_user_id', $scope['vendor_user_id']);
        }

        $purchases = $query->orderBy('created_at', 'desc')->get();
        $purchaseIds = $purchases->pluck('id')->toArray();

        $items = empty($purchaseIds) ? collect() : DB::table('vendor_purchase_items')
            ->join('product_pack_variants', 'vendor_purchase_items.variant_id', '=', 'product_pack_variants.id')
            ->join('products', 'product_pack_variants.product_id', '=', 'products.id')
            ->whereIn('vendor_purchase_items.purchase_id', $purchaseIds)
            ->select(
                'vendor_purchase_items.*',
                'products.name as product_name',
                'product_pack_variants.pack_size',
                'product_pack_variants.sku'
            )
            ->get()
            ->groupBy('purchase_id');

        $result = $purchases->map(function ($p) use ($items) {
            $p->items = $items->get($p->id, []);
            return $p;
        });

        return response()->json(['success' => true, 'data' => $result]);
    }

    /**
     * Create a Vendor Purchase Entry (No customer or vehicle details required).
     */
    public function storePurchase(Request $request)
    {
        $resolved = $this->resolveVendorForWrite($request);
        if (!empty($resolved['error'])) {
            return $resolved['error'];
        }
        $vendor = $resolved['vendor'];

        $validated = $request->validate([
            'supplier_bill_no' => 'nullable|string|max:100',
            'items' => 'required|array|min:1',
            'items.*.sku' => 'required|string',
            'items.*.qty' => 'required|integer|min:1',
            'items.*.unit_price' => 'required|numeric|min:0',
            'discount_amount' => 'nullable|numeric|min:0',
            'payment_method' => 'nullable|string|max:50',
            'payment_ref' => 'nullable|string|max:100',
            'notes' => 'nullable|string|max:500',
        ]);

        return DB::transaction(function () use ($validated, $vendor, $request) {
            $totals = $this->calculateTotals(
                $validated['items'],
                floatval($validated['discount_amount'] ?? 0)
            );

            if (!empty($totals['error'])) {
                return response()->json(['success' => false, 'message' => $totals['error']], 422);
            }

            $purchaseId = (string) Str::uuid();
            $purchaseNumber = $this->generateSequentialNumber('vendor_purchases', 'purchase_number', 'VPUR');
            $paymentMethod = $validated['payment_method'] ?? 'UPI';

            DB::table('vendor_purchases')->insert([
                'id' => $purchaseId,
                'purchase_number' => $purchaseNumber,
                'vendor_user_id' => $vendor->id,
                'vendor_name' => $vendor->name,
                'supplier_bill_no' => $validated['supplier_bill_no'] ?? null,
                'subtotal' => $totals['subtotal'],
                'discount_amount' => $totals['discount_amount'],
                'taxable_amount' => $totals['taxable_amount'],
                'cgst_amount' => $totals['cgst_amount'],
                'sgst_amount' => $totals['sgst_amount'],
                'grand_total' => $totals['grand_total'],
                'payment_method' => $paymentMethod,
                'payment_ref' => $validated['payment_ref'] ?? null,
                'payment_status' => 'PAID',
                'notes' => $validated['notes'] ?? null,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            $qtyByVariant = [];
            foreach ($validated['items'] as $item) {
                $variant = $totals['variants'][$item['sku']];
                DB::table('vendor_purchase_items')->insert([
                    'id' => (string) Str::uuid(),
                    'purchase_id' => $purchaseId,
                    'variant_id' => $variant->id,
                    'batch_number' => $item['batch_number'] ?? null,
                    'quantity' => $item['qty'],
                    'unit_price' => $item['unit_price'],
                    'line_total' => $item['unit_price'] * $item['qty'],
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
                $qtyByVariant[$variant->id] = ($qtyByVariant[$variant->id] ?? 0) + (int) $item['qty'];
            }

            // Increment per-vendor inventory
            foreach ($qtyByVariant as $variantId => $addedQty) {
                $existingInv = DB::table('vendor_inventories')
                    ->where('vendor_user_id', $vendor->id)
                    ->where('variant_id', $variantId)
                    ->lockForUpdate()
                    ->first();

                if ($existingInv) {
                    DB::table('vendor_inventories')
                        ->where('id', $existingInv->id)
                        ->update([
                            'purchased_qty' => (int) $existingInv->purchased_qty + $addedQty,
                            'available_qty' => (int) $existingInv->available_qty + $addedQty,
                            'updated_at' => now(),
                        ]);
                } else {
                    DB::table('vendor_inventories')->insert([
                        'id' => (string) Str::uuid(),
                        'vendor_user_id' => $vendor->id,
                        'variant_id' => $variantId,
                        'purchased_qty' => $addedQty,
                        'sold_qty' => 0,
                        'available_qty' => $addedQty,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                }
            }

            $purchase = DB::table('vendor_purchases')->where('id', $purchaseId)->first();
            $purchase->items = DB::table('vendor_purchase_items')
                ->join('product_pack_variants', 'vendor_purchase_items.variant_id', '=', 'product_pack_variants.id')
                ->join('products', 'product_pack_variants.product_id', '=', 'products.id')
                ->where('vendor_purchase_items.purchase_id', $purchaseId)
                ->select(
                    'vendor_purchase_items.*',
                    'products.name as product_name',
                    'product_pack_variants.pack_size',
                    'product_pack_variants.sku'
                )
                ->get();

            return response()->json([
                'success' => true,
                'message' => "Purchase entry {$purchaseNumber} recorded successfully.",
                'data' => $purchase,
            ], 201);
        });
    }

    /**
     * List Vendor Sales Entries.
     */
    public function indexSales(Request $request)
    {
        $scope = $this->resolveReadScope($request);
        if (!empty($scope['error'])) {
            return $scope['error'];
        }

        $query = DB::table('vendor_sales');
        if (!empty($scope['vendor_user_id'])) {
            $query->where('vendor_user_id', $scope['vendor_user_id']);
        }

        $sales = $query->orderBy('created_at', 'desc')->get();
        $saleIds = $sales->pluck('id')->toArray();

        $items = empty($saleIds) ? collect() : DB::table('vendor_sale_items')
            ->join('product_pack_variants', 'vendor_sale_items.variant_id', '=', 'product_pack_variants.id')
            ->join('products', 'product_pack_variants.product_id', '=', 'products.id')
            ->whereIn('vendor_sale_items.sale_id', $saleIds)
            ->select(
                'vendor_sale_items.*',
                'products.name as product_name',
                'product_pack_variants.pack_size',
                'product_pack_variants.sku'
            )
            ->get()
            ->groupBy('sale_id');

        $result = $sales->map(function ($s) use ($items) {
            $s->items = $items->get($s->id, []);
            return $s;
        });

        return response()->json(['success' => true, 'data' => $result]);
    }

    /**
     * Create a Vendor Sales Entry (Customer Name, Phone, Vehicle Number mandatory - same as Operator).
     */
    public function storeSale(Request $request)
    {
        $resolved = $this->resolveVendorForWrite($request);
        if (!empty($resolved['error'])) {
            return $resolved['error'];
        }
        $vendor = $resolved['vendor'];

        $validated = $request->validate([
            'customer_name' => [
                'required',
                'string',
                'min:3',
                'max:120',
                'regex:/^[a-zA-Z0-9\s\.\,\-\&]+$/',
            ],
            'customer_phone' => [
                'required',
                'string',
                'regex:/^(\+91[\-\s]?)?[6-9]\d{9}$/',
            ],
            'vehicle_number' => [
                'required',
                'string',
                'max:30',
                'regex:/^([A-Za-z]{2}[\s\-]?[0-9]{1,2}[\s\-]?[A-Za-z]{0,3}[\s\-]?[0-9]{4}|[0-9]{2}[\s\-]?BH[\s\-]?[0-9]{4}[\s\-]?[A-Za-z]{1,2}|Counter Sale|Direct Counter Sale)$/i',
            ],
            'items' => 'required|array|min:1',
            'items.*.sku' => 'required|string',
            'items.*.qty' => 'required|integer|min:1',
            'items.*.unit_price' => 'required|numeric|min:0',
            'discount_amount' => 'nullable|numeric|min:0',
            'payment_method' => 'nullable|string|max:50',
            'payment_ref' => 'nullable|string|max:100',
            'notes' => 'nullable|string|max:500',
        ], [
            'customer_name.required' => 'Customer / Fleet Name is required.',
            'customer_name.min' => 'Customer / Fleet Name must be at least 3 characters.',
            'customer_name.regex' => 'Customer Name contains invalid characters.',
            'customer_phone.required' => 'Customer Mobile is required.',
            'customer_phone.regex' => 'Please enter a valid 10-digit Indian mobile number (e.g. 9853675971 or +91 9853675971).',
            'vehicle_number.required' => 'Vehicle Registration Number is required.',
            'vehicle_number.regex' => 'Invalid vehicle registration format (e.g. OD05AX4892 or 22BH1234AA).',
        ]);

        return DB::transaction(function () use ($validated, $vendor) {
            $totals = $this->calculateTotals(
                $validated['items'],
                floatval($validated['discount_amount'] ?? 0)
            );

            if (!empty($totals['error'])) {
                return response()->json(['success' => false, 'message' => $totals['error']], 422);
            }

            // Aggregate requested quantities per variant and verify vendor's own available stock
            $requestedByVariant = [];
            $labelByVariant = [];
            foreach ($validated['items'] as $item) {
                $variant = $totals['variants'][$item['sku']];
                $requestedByVariant[$variant->id] = ($requestedByVariant[$variant->id] ?? 0) + (int) $item['qty'];
                if (!isset($labelByVariant[$variant->id])) {
                    $labelByVariant[$variant->id] = $variant->pack_size ? "{$variant->sku} ({$variant->pack_size})" : $variant->sku;
                }
            }

            $lockedInventories = [];
            foreach ($requestedByVariant as $variantId => $reqQty) {
                $inv = DB::table('vendor_inventories')
                    ->where('vendor_user_id', $vendor->id)
                    ->where('variant_id', $variantId)
                    ->lockForUpdate()
                    ->first();

                $available = $inv ? (int) $inv->available_qty : 0;
                if ($reqQty > $available) {
                    $label = $labelByVariant[$variantId] ?? $variantId;
                    return response()->json([
                        'success' => false,
                        'message' => "Insufficient stock for {$label}. Available: {$available}, Requested: {$reqQty}. Please record a purchase entry first.",
                    ], 422);
                }
                $lockedInventories[$variantId] = $inv;
            }

            $saleId = (string) Str::uuid();
            $saleNumber = $this->generateSequentialNumber('vendor_sales', 'sale_number', 'VSALE');
            $paymentMethod = $validated['payment_method'] ?? 'UPI';

            DB::table('vendor_sales')->insert([
                'id' => $saleId,
                'sale_number' => $saleNumber,
                'vendor_user_id' => $vendor->id,
                'vendor_name' => $vendor->name,
                'customer_name' => trim($validated['customer_name']),
                'customer_phone' => trim($validated['customer_phone']),
                'vehicle_number' => strtoupper(trim($validated['vehicle_number'])),
                'subtotal' => $totals['subtotal'],
                'discount_amount' => $totals['discount_amount'],
                'taxable_amount' => $totals['taxable_amount'],
                'cgst_amount' => $totals['cgst_amount'],
                'sgst_amount' => $totals['sgst_amount'],
                'grand_total' => $totals['grand_total'],
                'payment_method' => $paymentMethod,
                'payment_ref' => $validated['payment_ref'] ?? null,
                'payment_status' => 'PAID',
                'notes' => $validated['notes'] ?? null,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            foreach ($validated['items'] as $item) {
                $variant = $totals['variants'][$item['sku']];
                DB::table('vendor_sale_items')->insert([
                    'id' => (string) Str::uuid(),
                    'sale_id' => $saleId,
                    'variant_id' => $variant->id,
                    'batch_number' => $item['batch_number'] ?? null,
                    'quantity' => $item['qty'],
                    'unit_price' => $item['unit_price'],
                    'line_total' => $item['unit_price'] * $item['qty'],
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }

            // Deduct sold quantities from per-vendor inventory
            foreach ($requestedByVariant as $variantId => $soldQty) {
                $inv = $lockedInventories[$variantId];
                DB::table('vendor_inventories')
                    ->where('id', $inv->id)
                    ->update([
                        'sold_qty' => (int) $inv->sold_qty + $soldQty,
                        'available_qty' => max(0, (int) $inv->available_qty - $soldQty),
                        'updated_at' => now(),
                    ]);
            }

            $sale = DB::table('vendor_sales')->where('id', $saleId)->first();
            $sale->items = DB::table('vendor_sale_items')
                ->join('product_pack_variants', 'vendor_sale_items.variant_id', '=', 'product_pack_variants.id')
                ->join('products', 'product_pack_variants.product_id', '=', 'products.id')
                ->where('vendor_sale_items.sale_id', $saleId)
                ->select(
                    'vendor_sale_items.*',
                    'products.name as product_name',
                    'product_pack_variants.pack_size',
                    'product_pack_variants.sku'
                )
                ->get();

            return response()->json([
                'success' => true,
                'message' => "Sales entry {$saleNumber} recorded successfully.",
                'data' => $sale,
            ], 201);
        });
    }
}
