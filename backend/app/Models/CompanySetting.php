<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Schema;

class CompanySetting extends Model
{
    protected $table = 'company_settings';
    protected $primaryKey = 'setting_key';
    public $incrementing = false;
    protected $keyType = 'string';

    protected $fillable = [
        'setting_key',
        'setting_value',
    ];

    /**
     * Default values backed by config/company.php (.env)
     */
    public static function defaults(): array
    {
        $terms = config('company.terms', [
            'Manufactured strictly adhering to ISO 22241-1 & BIS specifications.',
            'Keep sealed and store between -11°C and 30°C away from direct sunlight.',
            'Electronic GST invoice generated under Section 31 of CGST Act.',
        ]);

        return [
            'name' => config('company.name', 'AYUSH GREEN ENERGY'),
            'brand' => config('company.brand', 'UltraBlue+ Diesel Exhaust Fluid (DEF)'),
            'brand_name' => 'UltraBlue+',
            'tagline' => config('company.tagline', 'High-Purity Genuine DEF & Industrial Lubricants for Fleets'),
            'manufacturer' => 'Ayush Green Energy',
            'proprietor' => 'Mr. Anil Kumar Nayak',
            'service_provider' => 'N&L Tech Solutions',
            'plant_address' => config('company.plant_address', 'At- Guagan, Dist- Bhadrak, Odisha, Pin- 756101, India'),
            'gstin' => config('company.gstin', '21AABCU9603R1ZM'),
            'cin' => config('company.cin', 'U23209OR2026PTC048912'),
            'phone' => config('company.phone', '+91 9853675971'),
            'sales_hotline' => config('company.phone', '+91 9853675971'),
            'support_phone' => config('company.phone', '+91 9853675971'),
            'email' => config('company.email', 'ayush.greenenergy1@gmail.com'),
            'portal_url' => 'https://ultrablueplus.com',
            'state' => config('company.state', 'Odisha'),
            'state_code' => config('company.state_code', '21'),
            'default_hsn' => config('company.default_hsn', '31021000'),
            'default_gst_rate' => (float) config('company.default_gst_rate', 18.00),
            'invoice_prefix' => config('company.invoice_prefix', 'INVOICE-'),
            'is_standard' => 'IS 17042 (PART 1): 2020',
            'bis_license' => 'CM/L-5200161078',
            'invoice_footer_image' => '',
            'terms' => is_array($terms) ? $terms : [],
        ];
    }

    /**
     * Get all company settings merged from DB over .env/config defaults.
     */
    public static function getAllMerged(): array
    {
        $settings = self::defaults();

        try {
            if (!Schema::hasTable('company_settings')) {
                return $settings;
            }

            $rows = self::query()->get();
            foreach ($rows as $row) {
                $key = $row->setting_key;
                $val = $row->setting_value;

                if ($key === 'terms') {
                    $decoded = json_decode((string) $val, true);
                    if (is_array($decoded)) {
                        $settings['terms'] = $decoded;
                    }
                } elseif ($key === 'default_gst_rate') {
                    if ($val !== null && $val !== '') {
                        $settings['default_gst_rate'] = (float) $val;
                    }
                } elseif ($val !== null) {
                    $settings[$key] = $val;
                }
            }
        } catch (\Throwable $e) {
            // Fall back cleanly to config/company.php defaults if DB is unavailable
        }

        return $settings;
    }

    /**
     * Get a single company setting value with DB override over config/env.
     */
    public static function getValue(string $key, $default = null)
    {
        $all = self::getAllMerged();
        return array_key_exists($key, $all) && $all[$key] !== null && $all[$key] !== ''
            ? $all[$key]
            : $default;
    }
}
