<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\InventoryController;
use App\Http\Controllers\Api\InvoiceController;
use App\Http\Controllers\Api\DistributorController;
use App\Http\Controllers\Api\OperatorController;
use App\Http\Controllers\Api\EnquiryController;
use App\Http\Controllers\Api\PromotionController;
use App\Http\Controllers\Api\ReportController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\ComplianceController;
use App\Http\Controllers\Api\TerritoryController;
use App\Http\Controllers\Api\DistributorOrderController;
use App\Http\Controllers\Api\GstController;
use App\Http\Controllers\Api\ShiftReconciliationController;
use App\Http\Controllers\Api\VendorController;
use App\Http\Controllers\Api\VendorEntryController;
use App\Http\Controllers\Api\SettingsController;

/*
|--------------------------------------------------------------------------
| UltraBlue+ Enterprise REST API Routes
|--------------------------------------------------------------------------
*/

// Authentication & JWT Endpoints
Route::post('/auth/login', [AuthController::class, 'login']);
Route::post('/auth/register', [AuthController::class, 'register']);
Route::get('/auth/me', [AuthController::class, 'me']);
Route::post('/auth/logout', [AuthController::class, 'logout']);

// Public & Product Endpoints
Route::get('/products', [ProductController::class, 'index']);
Route::get('/products/categories', [ProductController::class, 'categories']);
Route::post('/products/reorder', [ProductController::class, 'reorder']);
Route::get('/products/{id}', [ProductController::class, 'show']);
Route::post('/products', [ProductController::class, 'store']);
Route::put('/products/{id}', [ProductController::class, 'update']);
Route::patch('/products/{id}/toggle-status', [ProductController::class, 'toggleStatus']);
Route::delete('/products/{id}', [ProductController::class, 'destroy']);
Route::post('/upload', [ProductController::class, 'uploadImage']);
Route::get('/products/image/{filename}', [ProductController::class, 'serveImage']);
Route::post('/enquiries', [EnquiryController::class, 'store']);
Route::post('/distributors/register', [DistributorController::class, 'register']);

// GSTIN Instant Verification (Database First, then gstin.cloud API fallback with auto-cache)
Route::get('/gst/verify/{gstin?}', [GstController::class, 'verify']);
Route::post('/gst/verify', [GstController::class, 'verify']);

// Dynamic Promotions & Push Notifications
Route::get('/promotions', [PromotionController::class, 'index']);
Route::post('/promotions', [PromotionController::class, 'store']);
Route::delete('/promotions/{id}', [PromotionController::class, 'destroy']);

// Inventory & Multi-Depot Endpoints
Route::get('/inventory', [InventoryController::class, 'index']);
Route::get('/inventory/locations', [InventoryController::class, 'locations']);
Route::post('/inventory/locations', [InventoryController::class, 'storeLocation']);
Route::put('/inventory/locations/{id}', [InventoryController::class, 'updateLocation']);
Route::patch('/inventory/locations/{id}/toggle', [InventoryController::class, 'toggleLocationStatus']);
Route::delete('/inventory/locations/{id}', [InventoryController::class, 'deleteLocation']);
Route::post('/inventory/refill', [InventoryController::class, 'refill']);

// Sales POS Billing Endpoints (Strict Anti-Overbill)
Route::get('/invoices', [InvoiceController::class, 'index']);
Route::post('/invoices/create', [InvoiceController::class, 'store']);
Route::get('/invoices/{id}/pdf', [InvoiceController::class, 'downloadPdf']);

// Shift Reconciliations
Route::get('/shift-reconciliations', [ShiftReconciliationController::class, 'index']);
Route::post('/shift-reconciliations', [ShiftReconciliationController::class, 'store']);

// Distributor Management
Route::get('/distributors', [DistributorController::class, 'index']);
Route::post('/distributors', [DistributorController::class, 'store']);
Route::put('/distributors/{id}', [DistributorController::class, 'update']);
Route::patch('/distributors/{id}/status', [DistributorController::class, 'updateStatus']);
Route::get('/distributors/pricelist', [DistributorController::class, 'downloadPriceList']);
Route::get('/distributors/{id}/credit-ledger', [DistributorOrderController::class, 'creditLedger']);
Route::post('/distributors/settle-credit', [DistributorOrderController::class, 'settleCredit']);

// B2B Distributor Requisitions & Orders (Lifecycle: Placed -> Admin Approval -> Operator Billing)
Route::get('/distributor-orders', [DistributorOrderController::class, 'index']);
Route::post('/distributor-orders', [DistributorOrderController::class, 'store']);
Route::patch('/distributor-orders/{id}/approve', [DistributorOrderController::class, 'approve']);
Route::patch('/distributor-orders/{id}/reject', [DistributorOrderController::class, 'reject']);

// Territory & Geographic Locations (Stored in Database)
Route::get('/territories', [TerritoryController::class, 'index']);
Route::post('/territories', [TerritoryController::class, 'store']);
Route::put('/territories/{id}', [TerritoryController::class, 'update']);
Route::delete('/territories/{id}', [TerritoryController::class, 'destroy']);

// Operator Management
Route::get('/operators', [OperatorController::class, 'index']);
Route::post('/operators', [OperatorController::class, 'store']);
Route::put('/operators/{id}', [OperatorController::class, 'update']);
Route::patch('/operators/{id}', [OperatorController::class, 'update']);
Route::patch('/operators/{id}/status', [OperatorController::class, 'updateStatus']);
Route::patch('/operators/{id}/location', [OperatorController::class, 'updateLocation']);
Route::post('/operators/{id}/reset-pin', [OperatorController::class, 'resetPin']);

// Vendor Management (Admin)
Route::get('/vendors', [VendorController::class, 'index']);
Route::post('/vendors', [VendorController::class, 'store']);
Route::patch('/vendors/{id}/status', [VendorController::class, 'updateStatus']);
Route::post('/vendors/{id}/reset-pin', [VendorController::class, 'resetPin']);

// Vendor Purchase & Sales Entries
Route::get('/vendor/inventory', [VendorEntryController::class, 'indexInventory']);
Route::get('/vendor/purchases', [VendorEntryController::class, 'indexPurchases']);
Route::post('/vendor/purchases', [VendorEntryController::class, 'storePurchase']);
Route::get('/vendor/sales', [VendorEntryController::class, 'indexSales']);
Route::post('/vendor/sales', [VendorEntryController::class, 'storeSale']);

// Enquiries Management
Route::get('/enquiries', [EnquiryController::class, 'index']);
Route::patch('/enquiries/{id}/status', [EnquiryController::class, 'updateStatus']);
Route::post('/enquiries/{id}/quote', [EnquiryController::class, 'submitQuote']);
Route::post('/enquiries/{id}/reject', [EnquiryController::class, 'reject']);

// Aggregated Analytics & Reports
Route::get('/reports/summary', [ReportController::class, 'summary']);

// Company, GST, CIN & Invoice Settings (Admin Configurable, Readable by Web & Mobile)
Route::get('/settings/company', [SettingsController::class, 'getCompany']);
Route::put('/settings/company', [SettingsController::class, 'updateCompany']);
Route::post('/settings/company', [SettingsController::class, 'updateCompany']);

