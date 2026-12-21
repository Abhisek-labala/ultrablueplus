<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\GstinApiService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class GstController extends Controller
{
    public function __construct(
        private readonly GstinApiService $gstinService
    ) {}

    /**
     * Verify or search GSTIN details.
     * 1. Validates 15-character GSTIN format before any DB/API work
     * 2. Checks local database (distributor_profiles and gst_records)
     * 3. If not found, calls https://www.gstinapi.in/v1/gstin/{gstin}?include=profile
     * 4. Persists fetched API results into gst_records database table for caching
     */
    public function verify(Request $request, $gstin = null)
    {
        $inputGstin = (string) ($gstin ?: $request->input('gstin', ''));
        $trimmed = trim($inputGstin);

        if ($trimmed === '') {
            return response()->json([
                'success' => false,
                'message' => 'GSTIN number is required.',
            ], 400);
        }

        $cleanGstin = $this->gstinService->normalizeAndValidate($trimmed);
        if ($cleanGstin === null) {
            return response()->json([
                'success' => false,
                'message' => 'Invalid GSTIN format. Must be a 15-character alphanumeric GSTIN (e.g. 33AAACC1206D1ZN).',
            ], 400);
        }

        try {
            // STEP 1: Check existing distributor profiles in database
            $distributor = DB::table('distributor_profiles')->where('gstin', $cleanGstin)->first();

            // STEP 2: Check cached GST records in database
            $cachedGst = DB::table('gst_records')->where('gstin', $cleanGstin)->first();

            $forceRefresh = $request->boolean('refresh');
            $isCachedSandbox = $cachedGst && (
                str_contains($cachedGst->legal_name ?? '', 'SANDBOX TEST BUSINESS') ||
                str_contains($cachedGst->raw_data ?? '', '"sandbox":true')
            );

            // IF FOUND IN DATABASE (either distributor profile or cached GST record)
            if (($distributor || $cachedGst) && !$forceRefresh && !($isCachedSandbox && !$distributor)) {
                return response()->json(
                    $this->formatDatabaseResponse($cleanGstin, $distributor, $cachedGst)
                );
            }

            // STEP 3: NOT in database -> Fetch through gstinapi.in
            $result = $this->gstinService->lookup($cleanGstin);

            if (!$result['success']) {
                return response()->json([
                    'success' => false,
                    'message' => $result['message'] ?? 'GSTIN verification failed.',
                ], $result['status']);
            }

            $apiData = $result['data'];
            $addressDetails = is_array($apiData['address_details'] ?? null) ? $apiData['address_details'] : [];

            $legalName = $apiData['legal_name'] ?? '';
            $tradeName = $apiData['trade_name'] ?? '';
            $companyName = !empty($tradeName) ? $tradeName : $legalName;
            $state = $addressDetails['state'] ?? '';
            $stateCode = $apiData['state_code'] ?? substr($cleanGstin, 0, 2);
            $district = $addressDetails['district'] ?? '';
            $city = $apiData['city'] ?? ($addressDetails['city'] ?? $district);
            $address = $apiData['address'] ?? '';
            $pincode = $apiData['pincode'] ?? ($addressDetails['pincode'] ?? '');
            $pan = substr($cleanGstin, 2, 10);
            $status = $apiData['status'] ?? 'Active';
            $taxpayerType = $apiData['taxpayer_type'] ?? 'Regular';
            $constitution = $apiData['business_constitution'] ?? null;
            $regDate = $apiData['registration_date'] ?? null;
            $nature = $apiData['nature_of_business'] ?? null;

            // STEP 4: Store fetched record in database so subsequent lookups load from DB
            $recordId = $cachedGst?->id ?? (string) Str::uuid();
            DB::table('gst_records')->updateOrInsert(
                ['gstin' => $cleanGstin],
                [
                    'id' => $recordId,
                    'legal_name' => $legalName,
                    'trade_name' => $tradeName,
                    'status' => $status,
                    'taxpayer_type' => $taxpayerType,
                    'state' => $state,
                    'state_code' => $stateCode,
                    'district' => $district,
                    'address' => $address,
                    'pincode' => $pincode,
                    'pan' => $pan,
                    'registration_date' => $regDate,
                    'nature_of_business' => json_encode($nature),
                    'source' => 'API',
                    'raw_data' => json_encode($apiData),
                    'created_at' => $cachedGst?->created_at ?? now(),
                    'updated_at' => now(),
                ]
            );

            return response()->json([
                'success' => true,
                'source' => 'api',
                'is_in_database' => false,
                'is_registered_distributor' => false,
                'profile_complete' => $result['profile_complete'] ?? false,
                'message' => 'GST details verified via gstinapi.in and cached in database.',
                'distributor' => null,
                'data' => [
                    'gstin' => $cleanGstin,
                    'company_name' => $companyName,
                    'legal_name' => $legalName,
                    'trade_name' => $tradeName,
                    'status' => $status,
                    'state' => $state,
                    'state_code' => $stateCode,
                    'district' => $district,
                    'city' => $city,
                    'address' => $address,
                    'address_details' => $addressDetails,
                    'pincode' => $pincode,
                    'pan' => $pan,
                    'pan_no' => $pan,
                    'business_type' => !empty($constitution) ? $constitution : $taxpayerType,
                    'business_constitution' => $constitution,
                    'constitution' => $constitution ?? '',
                    'taxpayer_type' => $taxpayerType,
                    'registration_date' => $regDate,
                    'cancellation_date' => $apiData['cancellation_date'] ?? null,
                    'state_jurisdiction' => $apiData['state_jurisdiction'] ?? null,
                    'einvoice_status' => $apiData['einvoice_status'] ?? null,
                    'block_status' => $apiData['block_status'] ?? null,
                    'nature_of_business' => $nature,
                ],
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => 'Error verifying GSTIN: ' . $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Format response when GSTIN is served from local database cache or distributor profile.
     *
     * @return array<string, mixed>
     */
    private function formatDatabaseResponse(string $cleanGstin, ?object $distributor, ?object $cachedGst): array
    {
        $cachedRaw = !empty($cachedGst?->raw_data) ? json_decode($cachedGst->raw_data, true) : [];
        if (!is_array($cachedRaw)) {
            $cachedRaw = [];
        }

        $addressDetails = is_array($cachedRaw['address_details'] ?? null) ? $cachedRaw['address_details'] : null;

        $legalName = $cachedGst?->legal_name ?? $distributor?->company_name ?? '';
        $tradeName = $cachedGst?->trade_name ?? $distributor?->company_name ?? '';
        $companyName = !empty($tradeName) ? $tradeName : $legalName;
        $state = $cachedGst?->state ?? $distributor?->territory_state ?? '';
        $district = $cachedGst?->district ?? $distributor?->territory_city ?? '';
        $city = $cachedRaw['city'] ?? $district;
        $pan = $cachedGst?->pan ?? substr($cleanGstin, 2, 10);
        $status = $cachedGst?->status ?? 'Active';
        $stateCode = $cachedGst?->state_code ?? substr($cleanGstin, 0, 2);

        $nature = null;
        if (!empty($cachedGst?->nature_of_business)) {
            $decoded = json_decode($cachedGst->nature_of_business, true);
            $nature = $decoded ?? $cachedGst->nature_of_business;
        }

        $constitution = $cachedRaw['business_constitution'] ?? $cachedRaw['constitution'] ?? null;
        $businessType = !empty($constitution) ? $constitution : ($cachedGst?->taxpayer_type ?? 'Regular');

        return [
            'success' => true,
            'source' => 'database',
            'is_in_database' => true,
            'is_registered_distributor' => (bool) $distributor,
            'message' => $distributor
                ? 'GST details and distributor profile retrieved from database.'
                : 'GST details retrieved from database records.',
            'distributor' => $distributor ? [
                'id' => $distributor->id,
                'company_name' => $distributor->company_name,
                'contact_person' => $distributor->contact_person,
                'phone' => $distributor->phone,
                'email' => $distributor->email,
                'territory_city' => $distributor->territory_city,
                'territory_state' => $distributor->territory_state,
                'address' => $distributor->address ?? $cachedGst?->address,
                'business_type' => $distributor->business_type ?? $businessType,
                'registration_date' => $distributor->registration_date ?? $cachedGst?->registration_date,
                'pan_no' => $distributor->pan_no ?? $pan,
                'pincode' => $distributor->pincode ?? $cachedGst?->pincode,
                'gst_status' => $distributor->gst_status ?? $status,
                'credit_limit' => (float) $distributor->credit_limit,
                'account_status' => $distributor->account_status,
            ] : null,
            'data' => [
                'gstin' => $cleanGstin,
                'company_name' => $companyName,
                'legal_name' => $legalName,
                'trade_name' => $tradeName,
                'status' => $status,
                'state' => $state,
                'state_code' => $stateCode,
                'district' => $district,
                'city' => $city,
                'address' => $cachedGst?->address ?? '',
                'address_details' => $addressDetails,
                'pincode' => $cachedGst?->pincode ?? '',
                'pan' => $pan,
                'pan_no' => $pan,
                'business_type' => $businessType,
                'business_constitution' => $constitution,
                'constitution' => $constitution ?? '',
                'taxpayer_type' => $cachedGst?->taxpayer_type ?? 'Regular',
                'registration_date' => $cachedGst?->registration_date ?? null,
                'cancellation_date' => $cachedRaw['cancellation_date'] ?? null,
                'state_jurisdiction' => $cachedRaw['state_jurisdiction'] ?? null,
                'einvoice_status' => $cachedRaw['einvoice_status'] ?? null,
                'block_status' => $cachedRaw['block_status'] ?? null,
                'nature_of_business' => $nature,
            ],
        ];
    }
}
