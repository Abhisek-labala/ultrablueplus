<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Tests\TestCase;

class InvoiceTransporterAndShippingTest extends TestCase
{
    private string $locationId;
    private string $sku = 'UBP-TEST-20L';

    protected function setUp(): void
    {
        parent::setUp();

        // Build clean SQLite :memory: schema by executing the relevant migrations
        // (avoids unrelated Postgres-only ALTER COLUMN syntax in 2026_10_27_000001)
        Schema::dropAllTables();

        $migrations = [
            'database/migrations/2026_08_29_000001_create_ultrablue_schema.php',
            'database/migrations/2026_08_29_175918_add_is_gst_inclusive_to_products_table.php',
            'database/migrations/2026_09_08_000001_create_distributor_orders_and_credit_ledger.php',
            'database/migrations/2026_12_26_000001_create_company_settings_table.php',
            'database/migrations/2026_12_27_000001_add_gst_and_addresses_to_invoices_table.php',
            'database/migrations/2026_12_30_000001_add_transporter_and_shipping_details_to_invoices_table.php',
        ];

        foreach ($migrations as $path) {
            $migration = require base_path($path);
            $migration->up();
        }

        $this->locationId = (string) Str::uuid();
        DB::table('inventory_locations')->insert([
            'id' => $this->locationId,
            'code' => 'DEP-TEST-01',
            'name' => 'Rourkela Test Depot',
            'location_type' => 'depot',
            'address' => 'Test Industrial Estate',
            'city' => 'Rourkela',
            'state' => 'Odisha',
            'pincode' => '769001',
            'contact_phone' => '9853675971',
            'is_active' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $categoryId = (string) Str::uuid();
        DB::table('product_categories')->insert([
            'id' => $categoryId,
            'name' => 'Test DEF',
            'slug' => 'test-def',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $productId = (string) Str::uuid();
        DB::table('products')->insert([
            'id' => $productId,
            'category_id' => $categoryId,
            'name' => 'UltraBlue+ Test Bucket',
            'slug' => 'ultrablue-test-bucket',
            'hsn_code' => '31021000',
            'gst_rate' => 18.00,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $variantId = (string) Str::uuid();
        DB::table('product_pack_variants')->insert([
            'id' => $variantId,
            'product_id' => $productId,
            'sku' => $this->sku,
            'pack_size' => '20L Bucket',
            'volume_in_litres' => 20.00,
            'standard_mrp' => 1200.00,
            'distributor_base_price' => 950.00,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        DB::table('inventory_batches')->insert([
            'id' => (string) Str::uuid(),
            'location_id' => $this->locationId,
            'variant_id' => $variantId,
            'batch_number' => 'BATCH-TEST-001',
            'mfg_date' => '2026-01-01',
            'expiry_date' => '2028-01-01',
            'available_stock' => 100,
            'reserved_stock' => 0,
            'min_threshold' => 10,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function test_creates_invoice_without_optional_transporter_and_shipping_details(): void
    {
        $response = $this->postJson('/api/invoices/create', [
            'customer_name' => 'M/S. SRI RAMA KRUSHNA TRADERS',
            'customer_phone' => '+919437099881',
            'customer_gstin' => '21AGLPS3346J1Z8',
            'customer_address' => '0, PENTHA STREET, BELLAGUNTHA',
            'location_id' => $this->locationId,
            'operator_name' => 'Ramesh Nayak',
            'payment_method' => 'Cash',
            'items' => [
                ['sku' => $this->sku, 'qty' => 2, 'unit_price' => 1200],
            ],
        ]);

        $response->assertStatus(201)->assertJson(['success' => true]);
        $invoiceNumber = $response->json('invoice_number');

        $invoice = DB::table('invoices')->where('invoice_number', $invoiceNumber)->first();
        $this->assertNotNull($invoice);
        $this->assertNull($invoice->transporter_name);
        $this->assertNull($invoice->vehicle_number);
        $this->assertNull($invoice->driver_number);
        $this->assertNull($invoice->shipping_name);
        $this->assertNull($invoice->shipping_gstin);
        $this->assertNull($invoice->shipping_phone);
        $this->assertNull($invoice->shipping_address);

        $htmlResponse = $this->get("/api/invoices/{$invoiceNumber}/pdf?format=html");
        $htmlResponse->assertStatus(200);
        $html = $htmlResponse->getContent();
        $this->assertStringContainsString('width="35%"', $html);
        $this->assertStringContainsString('AYUSH GREEN ENERGY', $html);
        $this->assertStringNotContainsString('plant-address', $html);
        $this->assertStringContainsString('Invoice &amp; Dispensing Info', $html);
        $this->assertStringContainsString('Billed To / Recipient Details', $html);
        $this->assertStringNotContainsString('Transporter Details', $html);
        $this->assertStringNotContainsString('Shipping Details', $html);
        $this->assertStringNotContainsString('Vehicle Reg No:', $html);
    }

    public function test_creates_invoice_with_transporter_and_separate_shipping_details_and_renders_pdf_sections(): void
    {
        $response = $this->postJson('/api/invoices/create', [
            'customer_name' => 'M/S OMM NAMAH SHIVAY TRANSPORT',
            'customer_phone' => '+919658214578',
            'customer_gstin' => '21AVPPB9577R1ZP',
            'customer_address' => 'PLOT NO-218/1175, JAGULA DHAMARA',
            'transporter_name' => 'Kalinga Freight Movers',
            'vehicle_number' => 'od05as6033',
            'driver_number' => '9853675971',
            'shipping_name' => 'Dhamara Port Yard Site B',
            'shipping_gstin' => '21aabcu9603r1zm',
            'shipping_phone' => '+91 9123456789',
            'shipping_address' => 'Gate 3, Dhamara Port Terminal, Bhadrak',
            'location_id' => $this->locationId,
            'operator_name' => 'Anil Kumar Nayak',
            'payment_method' => 'Cash',
            'items' => [
                ['sku' => $this->sku, 'qty' => 3, 'unit_price' => 1200],
            ],
        ]);

        $response->assertStatus(201)->assertJson(['success' => true]);
        $invoiceNumber = $response->json('invoice_number');

        $invoice = DB::table('invoices')->where('invoice_number', $invoiceNumber)->first();
        $this->assertNotNull($invoice);
        $this->assertSame('Kalinga Freight Movers', $invoice->transporter_name);
        $this->assertSame('OD05AS6033', $invoice->vehicle_number);
        $this->assertSame('9853675971', $invoice->driver_number);
        $this->assertSame('Dhamara Port Yard Site B', $invoice->shipping_name);
        $this->assertSame('21AABCU9603R1ZM', $invoice->shipping_gstin);
        $this->assertSame('+91 9123456789', $invoice->shipping_phone);
        $this->assertSame('Gate 3, Dhamara Port Terminal, Bhadrak', $invoice->shipping_address);

        $listResponse = $this->getJson('/api/invoices');
        $listResponse->assertStatus(200)
            ->assertJsonPath('data.0.transporter_name', 'Kalinga Freight Movers')
            ->assertJsonPath('data.0.driver_number', '9853675971')
            ->assertJsonPath('data.0.shipping_name', 'Dhamara Port Yard Site B')
            ->assertJsonPath('data.0.shipping_gstin', '21AABCU9603R1ZM')
            ->assertJsonPath('data.0.shipping_phone', '+91 9123456789');

        $htmlResponse = $this->get("/api/invoices/{$invoiceNumber}/pdf?format=html");
        $htmlResponse->assertStatus(200);
        $html = $htmlResponse->getContent();

        $this->assertStringContainsString('width="35%"', $html);
        $this->assertStringContainsString('AYUSH GREEN ENERGY', $html);
        $this->assertStringNotContainsString('plant-address', $html);
        $this->assertStringContainsString('Invoice &amp; Dispensing Info', $html);
        $this->assertStringContainsString('Billed To / Recipient Details', $html);
        $this->assertStringContainsString('Transporter Details', $html);
        $this->assertStringContainsString('Kalinga Freight Movers', $html);
        $this->assertStringContainsString('OD05AS6033', $html);
        $this->assertStringContainsString('9853675971', $html);
        $this->assertStringContainsString('Shipping Details', $html);
        $this->assertStringContainsString('Dhamara Port Yard Site B', $html);
        $this->assertStringContainsString('21AABCU9603R1ZM', $html);
        $this->assertStringContainsString('Gate 3, Dhamara Port Terminal, Bhadrak', $html);
        $this->assertStringNotContainsString('Vehicle Reg No:', $html);

        // Verify Vehicle Reg No and Shipping Address are NOT inside Billed To / Recipient Details
        $billedToPos = strpos($html, 'Billed To / Recipient Details');
        $transporterPos = strpos($html, 'Transporter Details');
        $this->assertNotFalse($billedToPos);
        $this->assertNotFalse($transporterPos);
        $billedToChunk = substr($html, $billedToPos, $transporterPos - $billedToPos);
        $this->assertStringNotContainsString('OD05AS6033', $billedToChunk);
        $this->assertStringNotContainsString('Shipping Address:', $billedToChunk);
    }

    public function test_rejects_invalid_shipping_gstin_and_driver_phone(): void
    {
        $response = $this->postJson('/api/invoices/create', [
            'customer_name' => 'Valid Fleet Name',
            'location_id' => $this->locationId,
            'shipping_gstin' => 'INVALIDGSTIN',
            'driver_number' => '12345',
            'shipping_phone' => '123',
            'items' => [
                ['sku' => $this->sku, 'qty' => 1, 'unit_price' => 1200],
            ],
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['shipping_gstin', 'driver_number', 'shipping_phone']);
    }
}
