<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CompanySetting;
use Illuminate\Http\Request;

class SettingsController extends Controller
{
    /**
     * Get company, GST, CIN, and invoice settings (DB overrides .env defaults).
     */
    public function getCompany(Request $request)
    {
        $settings = CompanySetting::getAllMerged();

        return response()->json([
            'success' => true,
            'data' => $this->formatPayload($settings, $request->getSchemeAndHttpHost()),
        ]);
    }

    /**
     * Update company, GST, CIN, and invoice settings from Admin Settings.
     */
    public function updateCompany(Request $request)
    {
        $validated = $request->validate([
            'name' => 'required|string|min:2|max:200',
            'brand' => 'nullable|string|max:200',
            'brand_name' => 'nullable|string|max:120',
            'brandName' => 'nullable|string|max:120',
            'tagline' => 'nullable|string|max:300',
            'manufacturer' => 'nullable|string|max:200',
            'proprietor' => 'nullable|string|max:150',
            'plant_address' => 'nullable|string|max:400',
            'plantAddress' => 'nullable|string|max:400',
            'gstin' => ['required', 'string', 'regex:/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/i'],
            'phone' => 'nullable|string|max:50',
            'sales_hotline' => 'nullable|string|max:50',
            'salesHotline' => 'nullable|string|max:50',
            'support_phone' => 'nullable|string|max:50',
            'supportPhone' => 'nullable|string|max:50',
            'email' => 'required|email|max:150',
            'state' => 'nullable|string|max:100',
            'state_code' => 'nullable|string|max:10',
            'stateCode' => 'nullable|string|max:10',
            'default_hsn' => 'nullable|string|max:20',
            'defaultHsn' => 'nullable|string|max:20',
            'default_gst_rate' => 'nullable|numeric|min:0|max:100',
            'defaultGstRate' => 'nullable|numeric|min:0|max:100',
            'invoice_prefix' => 'nullable|string|max:30',
            'invoicePrefix' => 'nullable|string|max:30',
            'invoice_next_number' => 'nullable|integer|min:1|max:9999999',
            'invoiceNextNumber' => 'nullable|integer|min:1|max:9999999',
            'is_standard' => 'nullable|string|max:100',
            'isStandard' => 'nullable|string|max:100',
            'bis_license' => 'nullable|string|max:100',
            'bisLicense' => 'nullable|string|max:100',
            'invoice_footer_image' => 'nullable|string|max:1000',
            'invoiceFooterImage' => 'nullable|string|max:1000',
            'invoice_footer_width' => 'nullable|integer|min:20|max:100',
            'invoiceFooterWidth' => 'nullable|integer|min:20|max:100',
            'invoice_footer_height' => 'nullable|integer|min:40|max:240',
            'invoiceFooterHeight' => 'nullable|integer|min:40|max:240',
            'invoice_footer_align' => 'nullable|string|in:left,center,right',
            'invoiceFooterAlign' => 'nullable|string|in:left,center,right',
            'terms' => 'nullable|array',
            'terms.*' => 'string|max:500',
        ], [
            'gstin.regex' => 'Please enter a valid 15-character GSTIN (e.g. 21AABCU9603R1ZM).',
        ]);

        $pick = function (string $snake, string $camel = null) use ($request) {
            if ($request->has($snake)) {
                return $request->input($snake);
            }
            if ($camel && $request->has($camel)) {
                return $request->input($camel);
            }
            return null;
        };

        $phoneVal = $pick('phone') ?? $pick('support_phone', 'supportPhone') ?? $pick('sales_hotline', 'salesHotline');

        $pairs = [
            'name' => trim((string) $validated['name']),
            'brand' => trim((string) ($pick('brand') ?? '')),
            'brand_name' => trim((string) ($pick('brand_name', 'brandName') ?? '')),
            'tagline' => trim((string) ($pick('tagline') ?? '')),
            'manufacturer' => trim((string) ($pick('manufacturer') ?? '')),
            'proprietor' => trim((string) ($pick('proprietor') ?? '')),
            'plant_address' => trim((string) ($pick('plant_address', 'plantAddress') ?? '')),
            'gstin' => strtoupper(trim((string) $validated['gstin'])),
            'phone' => trim((string) ($phoneVal ?? '')),
            'sales_hotline' => trim((string) ($pick('sales_hotline', 'salesHotline') ?? $phoneVal ?? '')),
            'support_phone' => trim((string) ($pick('support_phone', 'supportPhone') ?? $phoneVal ?? '')),
            'email' => strtolower(trim((string) $validated['email'])),
            'state' => trim((string) ($pick('state') ?? '')),
            'state_code' => trim((string) ($pick('state_code', 'stateCode') ?? '')),
            'default_hsn' => trim((string) ($pick('default_hsn', 'defaultHsn') ?? '')),
            'default_gst_rate' => (string) ($pick('default_gst_rate', 'defaultGstRate') ?? '18'),
            'invoice_prefix' => trim((string) ($pick('invoice_prefix', 'invoicePrefix') ?? 'INVOICE-')),
            'invoice_next_number' => ($pick('invoice_next_number', 'invoiceNextNumber') !== null && $pick('invoice_next_number', 'invoiceNextNumber') !== '')
                ? (string) max(1, (int) $pick('invoice_next_number', 'invoiceNextNumber'))
                : '',
            'is_standard' => trim((string) ($pick('is_standard', 'isStandard') ?? '')),
            'bis_license' => trim((string) ($pick('bis_license', 'bisLicense') ?? '')),
            'invoice_footer_image' => trim((string) ($pick('invoice_footer_image', 'invoiceFooterImage') ?? '')),
            'invoice_footer_width' => ($pick('invoice_footer_width', 'invoiceFooterWidth') !== null && $pick('invoice_footer_width', 'invoiceFooterWidth') !== '')
                ? (string) max(20, min(100, (int) $pick('invoice_footer_width', 'invoiceFooterWidth')))
                : '',
            'invoice_footer_height' => ($pick('invoice_footer_height', 'invoiceFooterHeight') !== null && $pick('invoice_footer_height', 'invoiceFooterHeight') !== '')
                ? (string) max(40, min(240, (int) $pick('invoice_footer_height', 'invoiceFooterHeight')))
                : '',
            'invoice_footer_align' => in_array(strtolower(trim((string) ($pick('invoice_footer_align', 'invoiceFooterAlign') ?? ''))), ['left', 'center', 'right'], true)
                ? strtolower(trim((string) $pick('invoice_footer_align', 'invoiceFooterAlign')))
                : '',
        ];

        foreach ($pairs as $key => $value) {
            // Only overwrite if key was explicitly sent in request (or required)
            if ($key === 'name' || $key === 'gstin' || $key === 'email' || $value !== '') {
                CompanySetting::updateOrCreate(
                    ['setting_key' => $key],
                    ['setting_value' => $value]
                );
            } else {
                // Allow explicitly clearing optional fields like invoice_footer_image
                if ($request->exists($key) || ($key === 'invoice_footer_image' && ($request->exists('invoiceFooterImage') || $request->exists('invoice_footer_image')))) {
                    CompanySetting::updateOrCreate(
                        ['setting_key' => $key],
                        ['setting_value' => $value]
                    );
                }
            }
        }

        if ($request->has('terms') && is_array($request->input('terms'))) {
            $cleanTerms = array_values(array_filter(array_map('trim', $request->input('terms')), fn ($t) => $t !== ''));
            CompanySetting::updateOrCreate(
                ['setting_key' => 'terms'],
                ['setting_value' => json_encode($cleanTerms)]
            );
        }

        $merged = CompanySetting::getAllMerged();

        return response()->json([
            'success' => true,
            'message' => 'Company, GST & invoice settings saved successfully.',
            'data' => $this->formatPayload($merged, $request->getSchemeAndHttpHost()),
        ]);
    }

    private function formatPayload(array $s, string $requestOrigin = ''): array
    {
        $footerImage = trim((string) ($s['invoice_footer_image'] ?? ''));
        if ($footerImage !== '' && $requestOrigin !== '') {
            if (str_starts_with($footerImage, '/')) {
                $footerImage = rtrim($requestOrigin, '/') . $footerImage;
            } elseif (preg_match('#^https?://(127\.0\.0\.1|localhost)(:\d+)?(/.*)$#i', $footerImage, $m)) {
                $footerImage = rtrim($requestOrigin, '/') . $m[3];
            }
        }
        return [
            'name' => $s['name'],
            'brand' => $s['brand'],
            'brandName' => $s['brand_name'],
            'brand_name' => $s['brand_name'],
            'tagline' => $s['tagline'],
            'manufacturer' => $s['manufacturer'],
            'proprietor' => $s['proprietor'],
            'serviceProvider' => $s['service_provider'],
            'service_provider' => $s['service_provider'],
            'plantAddress' => $s['plant_address'],
            'plant_address' => $s['plant_address'],
            'gstin' => $s['gstin'],
            'cin' => $s['cin'],
            'phone' => $s['phone'],
            'salesHotline' => $s['sales_hotline'],
            'sales_hotline' => $s['sales_hotline'],
            'supportPhone' => $s['support_phone'],
            'support_phone' => $s['support_phone'],
            'email' => $s['email'],
            'portalUrl' => $s['portal_url'],
            'portal_url' => $s['portal_url'],
            'state' => $s['state'],
            'stateCode' => $s['state_code'],
            'state_code' => $s['state_code'],
            'defaultHsn' => $s['default_hsn'],
            'default_hsn' => $s['default_hsn'],
            'defaultGstRate' => (float) $s['default_gst_rate'],
            'default_gst_rate' => (float) $s['default_gst_rate'],
            'invoicePrefix' => $s['invoice_prefix'],
            'invoice_prefix' => $s['invoice_prefix'],
            'invoiceNextNumber' => max(1, (int) ($s['invoice_next_number'] ?? 1)),
            'invoice_next_number' => max(1, (int) ($s['invoice_next_number'] ?? 1)),
            'nextInvoicePreview' => CompanySetting::resolveNextInvoiceNumber(
                $s['invoice_prefix'],
                max(1, (int) ($s['invoice_next_number'] ?? 1)),
                false
            )['invoice_number'],
            'next_invoice_preview' => CompanySetting::resolveNextInvoiceNumber(
                $s['invoice_prefix'],
                max(1, (int) ($s['invoice_next_number'] ?? 1)),
                false
            )['invoice_number'],
            'isStandard' => $s['is_standard'],
            'is_standard' => $s['is_standard'],
            'bisLicense' => $s['bis_license'],
            'bis_license' => $s['bis_license'],
            'invoiceFooterImage' => $footerImage,
            'invoice_footer_image' => $footerImage,
            'invoiceFooterWidth' => max(20, min(100, (int) ($s['invoice_footer_width'] ?? 100))),
            'invoice_footer_width' => max(20, min(100, (int) ($s['invoice_footer_width'] ?? 100))),
            'invoiceFooterHeight' => max(40, min(240, (int) ($s['invoice_footer_height'] ?? 120))),
            'invoice_footer_height' => max(40, min(240, (int) ($s['invoice_footer_height'] ?? 120))),
            'invoiceFooterAlign' => in_array(strtolower((string) ($s['invoice_footer_align'] ?? 'center')), ['left', 'center', 'right'], true)
                ? strtolower((string) ($s['invoice_footer_align'] ?? 'center'))
                : 'center',
            'invoice_footer_align' => in_array(strtolower((string) ($s['invoice_footer_align'] ?? 'center')), ['left', 'center', 'right'], true)
                ? strtolower((string) ($s['invoice_footer_align'] ?? 'center'))
                : 'center',
            'terms' => $s['terms'],
        ];
    }
}
