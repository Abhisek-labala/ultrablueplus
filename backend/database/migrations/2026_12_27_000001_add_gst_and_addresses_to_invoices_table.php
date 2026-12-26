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
                if (!Schema::hasColumn('invoices', 'customer_gstin')) {
                    $table->string('customer_gstin', 20)->nullable()->after('customer_phone');
                }
                if (!Schema::hasColumn('invoices', 'customer_address')) {
                    $table->text('customer_address')->nullable()->after('customer_gstin');
                }
                if (!Schema::hasColumn('invoices', 'shipping_address')) {
                    $table->text('shipping_address')->nullable()->after('customer_address');
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('invoices')) {
            Schema::table('invoices', function (Blueprint $table) {
                $cols = [];
                if (Schema::hasColumn('invoices', 'shipping_address')) {
                    $cols[] = 'shipping_address';
                }
                if (Schema::hasColumn('invoices', 'customer_address')) {
                    $cols[] = 'customer_address';
                }
                if (Schema::hasColumn('invoices', 'customer_gstin')) {
                    $cols[] = 'customer_gstin';
                }
                if (!empty($cols)) {
                    $table->dropColumn($cols);
                }
            });
        }
    }
};
