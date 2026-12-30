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
            'invoice_next_number' => 1,
            'is_standard' => 'IS 17042 (PART 1): 2020',
            'bis_license' => 'CM/L-5200161078',
            'invoice_footer_image' => '',
            'invoice_footer_width' => 100,
            'invoice_footer_height' => 120,
            'invoice_footer_align' => 'center',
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
                } elseif ($key === 'invoice_next_number') {
                    if ($val !== null && $val !== '') {
                        $settings['invoice_next_number'] = max(1, (int) $val);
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

    /**
     * Build the effective invoice number prefix before the zero-padded sequence.
     * - If the configured prefix already contains a year/FY (e.g. "AG 2026-27"),
     *   do not append the 2-digit year again; just ensure a trailing separator.
     * - Otherwise preserve the legacy "{PREFIX}{YY}-" format (e.g. "INVOICE-26-").
     */
    public static function buildInvoicePrefix(?string $rawPrefix = null, ?string $year = null): string
    {
        $prefix = trim((string) ($rawPrefix ?? self::getValue('invoice_prefix', 'INVOICE-')));
        if ($prefix === '') {
            $prefix = 'INVOICE-';
        }

        $yy = $year ?? date('y');
        $hasYear = (bool) preg_match('/(?:19|20)\d{2}/', $prefix) || (bool) preg_match('/\b\d{2}-\d{2}\b/', $prefix);

        if ($hasYear) {
            return preg_match('/[-\/]$/', $prefix) ? $prefix : "{$prefix}-";
        }

        return "{$prefix}{$yy}-";
    }

    /**
     * Compute the next unique sequential invoice number for the given prefix
     * and configured minimum starting index.
     */
    public static function resolveNextInvoiceNumber(?string $rawPrefix = null, ?int $minStartIndex = null, bool $lock = false): array
    {
        $effectivePrefix = self::buildInvoicePrefix($rawPrefix);
        $configuredNext = max(1, (int) ($minStartIndex ?? self::getValue('invoice_next_number', 1)));

        $likePattern = str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $effectivePrefix) . '%';
        $dbNext = 1;

        try {
            if (Schema::hasTable('invoices')) {
                $query = \Illuminate\Support\Facades\DB::table('invoices')
                    ->where('invoice_number', 'LIKE', $likePattern);

                if ($lock) {
                    $query->lockForUpdate();
                }

                $existingInvoices = $query->pluck('invoice_number');
                $escapedPrefix = preg_quote($effectivePrefix, '/');

                foreach ($existingInvoices as $invNo) {
                    if ($invNo && preg_match('/^' . $escapedPrefix . '(\d+)$/', $invNo, $matches)) {
                        $candidateNext = ((int) $matches[1]) + 1;
                        if ($candidateNext > $dbNext) {
                            $dbNext = $candidateNext;
                        }
                    }
                }

                $nextIndex = max($configuredNext, $dbNext);

                // Guard against any existing non-sequential duplicate in DB
                do {
                    $candidate = $effectivePrefix . $nextIndex;
                    $exists = \Illuminate\Support\Facades\DB::table('invoices')
                        ->where('invoice_number', $candidate)
                        ->exists();
                    if ($exists) {
                        $nextIndex++;
                    }
                } while ($exists);

                return [
                    'prefix' => $effectivePrefix,
                    'next_index' => $nextIndex,
                    'invoice_number' => $candidate,
                    'configured_next' => $configuredNext,
                    'db_next' => $dbNext,
                ];
            }
        } catch (\Throwable $e) {
            // Fall back to configured starting index if table/DB lookup fails
        }

        $nextIndex = max($configuredNext, $dbNext);
        return [
            'prefix' => $effectivePrefix,
            'next_index' => $nextIndex,
            'invoice_number' => $effectivePrefix . $nextIndex,
            'configured_next' => $configuredNext,
            'db_next' => $dbNext,
        ];
    }
}
