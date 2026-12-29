<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('invoices')) {
            Schema::table('invoices', function (Blueprint $table) {
                if (!Schema::hasColumn('invoices', 'transporter_name')) {
                    $table->string('transporter_name', 150)->nullable()->after('vehicle_number');
                }
                if (!Schema::hasColumn('invoices', 'driver_number')) {
                    $table->string('driver_number', 25)->nullable()->after('transporter_name');
                }
                if (!Schema::hasColumn('invoices', 'shipping_name')) {
                    $table->string('shipping_name', 150)->nullable()->after('customer_address');
                }
                if (!Schema::hasColumn('invoices', 'shipping_gstin')) {
                    $table->string('shipping_gstin', 20)->nullable()->after('shipping_name');
                }
                if (!Schema::hasColumn('invoices', 'shipping_phone')) {
                    $table->string('shipping_phone', 25)->nullable()->after('shipping_gstin');
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('invoices')) {
            Schema::table('invoices', function (Blueprint $table) {
                $cols = [];
                foreach (['shipping_phone', 'shipping_gstin', 'shipping_name', 'driver_number', 'transporter_name'] as $col) {
                    if (Schema::hasColumn('invoices', $col)) {
                        $cols[] = $col;
                    }
                }
                if (!empty($cols)) {
                    $table->dropColumn($cols);
                }
            });
        }
    }
};
