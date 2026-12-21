<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Sleep;
use Tests\TestCase;

class GstinVerificationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'services.gstin.api_key' => 'test_gstinapi_key',
            'services.gstin.base_url' => 'https://www.gstinapi.in',
        ]);
    }

    public function test_rejects_invalid_gstin_format_without_calling_external_api(): void
    {
        Http::fake();

        $response = $this->getJson('/api/gst/verify/INVALID123');

        $response->assertStatus(400)
            ->assertJson([
                'success' => false,
            ]);

        Http::assertNothingSent();
    }

    public function test_successful_lookup_uses_include_profile_caches_record_and_logs_credits(): void
    {
        Log::spy();

        Http::fake([
            'https://www.gstinapi.in/v1/gstin/33AAACC1206D1ZN*' => Http::response([
                'success' => true,
                'gstin' => '33AAACC1206D1ZN',
                'credits_remaining' => 487,
                'response_ms' => 312,
                'profile_complete' => true,
                'data' => [
                    'gstin' => '33AAACC1206D1ZN',
                    'legal_name' => 'CENTRAL WAREHOUSING CORPORATION',
                    'trade_name' => 'CENTRAL WAREHOUSING CORPORATION',
                    'status' => 'Active',
                    'taxpayer_type' => 'Regular',
                    'business_constitution' => 'Public Sector Undertaking',
                    'registration_date' => '2017-07-01',
                    'cancellation_date' => null,
                    'state_code' => '33',
                    'state_jurisdiction' => 'TN001',
                    'address' => 'No.4, Thiruvalar Illam, North Avenue, Srinagar Colony, Saidapet, Chennai',
                    'city' => 'Saidapet, Chennai',
                    'address_details' => [
                        'building_number' => 'No.4',
                        'building_name' => 'Thiruvalar Illam',
                        'floor' => null,
                        'street' => 'North Avenue',
                        'locality' => 'Srinagar Colony, Saidapet, Chennai',
                        'district' => 'Chennai',
                        'city' => 'Chennai',
                        'state' => 'Tamil Nadu',
                        'landmark' => null,
                        'pincode' => '600015',
                    ],
                    'pincode' => '600015',
                    'nature_of_business' => ['Warehouse / Depot'],
                    'einvoice_status' => 'Yes',
                    'block_status' => 'Unblocked',
                ],
            ], 200),
        ]);

        // Lowercase input should be uppercased before calling API
        $response = $this->getJson('/api/gst/verify/33aaacc1206d1zn');

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'source' => 'api',
                'profile_complete' => true,
                'data' => [
                    'gstin' => '33AAACC1206D1ZN',
                    'legal_name' => 'CENTRAL WAREHOUSING CORPORATION',
                    'business_constitution' => 'Public Sector Undertaking',
                    'einvoice_status' => 'Yes',
                    'city' => 'Saidapet, Chennai',
                    'address_details' => [
                        'floor' => null,
                        'landmark' => null,
                        'pincode' => '600015',
                    ],
                ],
            ]);

        Http::assertSent(function ($request) {
            return $request->url() === 'https://www.gstinapi.in/v1/gstin/33AAACC1206D1ZN?include=profile'
                && $request->hasHeader('x-api-key', 'test_gstinapi_key');
        });

        Log::shouldHaveReceived('info')->withArgs(function (string $message, array $context) {
            return $message === 'GSTIN API lookup succeeded'
                && ($context['credits_remaining'] ?? null) === 487;
        })->once();

        $this->assertDatabaseHas('gst_records', [
            'gstin' => '33AAACC1206D1ZN',
            'legal_name' => 'CENTRAL WAREHOUSING CORPORATION',
        ]);
    }

    public function test_retries_up_to_3_attempts_on_429_and_502(): void
    {
        Sleep::fake();

        Http::fake([
            'https://www.gstinapi.in/v1/gstin/*' => Http::sequence()
                ->push(['success' => false, 'error' => 'Rate limit exceeded'], 429)
                ->push(['success' => false, 'error' => 'Provider unavailable'], 502)
                ->push([
                    'success' => true,
                    'gstin' => '33AAACC1206D1ZN',
                    'credits_remaining' => 486,
                    'response_ms' => 210,
                    'data' => [
                        'gstin' => '33AAACC1206D1ZN',
                        'legal_name' => 'CENTRAL WAREHOUSING CORPORATION',
                        'trade_name' => 'CENTRAL WAREHOUSING CORPORATION',
                        'status' => 'Active',
                    ],
                ], 200),
        ]);

        $response = $this->getJson('/api/gst/verify/33AAACC1206D1ZN');

        $response->assertStatus(200)
            ->assertJson(['success' => true]);

        Http::assertSentCount(3);
    }

    public function test_never_retries_404_or_402_and_returns_distinct_messages(): void
    {
        Sleep::fake();

        Http::fake([
            'https://www.gstinapi.in/v1/gstin/33AAACC1206D1ZN*' => Http::response([
                'success' => false,
                'error' => 'GSTIN not found',
            ], 404),
            'https://www.gstinapi.in/v1/gstin/27AAACR5055K1Z7*' => Http::response([
                'success' => false,
                'error' => 'Insufficient credits',
            ], 402),
        ]);

        $notFoundResponse = $this->getJson('/api/gst/verify/33AAACC1206D1ZN');
        $notFoundResponse->assertStatus(404)
            ->assertJson(['success' => false]);

        $creditsResponse = $this->getJson('/api/gst/verify/27AAACR5055K1Z7');
        $creditsResponse->assertStatus(503)
            ->assertJson(['success' => false]);

        $this->assertNotSame(
            $notFoundResponse->json('message'),
            $creditsResponse->json('message')
        );
        $this->assertStringContainsString('not found', strtolower($notFoundResponse->json('message')));
        $this->assertStringContainsString('credit', strtolower($creditsResponse->json('message')));

        Http::assertSentCount(2);
    }

    public function test_never_retries_401_or_403(): void
    {
        Sleep::fake();

        Http::fake([
            'https://www.gstinapi.in/v1/gstin/33AAACC1206D1ZN*' => Http::response([
                'success' => false,
                'error' => 'Invalid API key',
            ], 401),
            'https://www.gstinapi.in/v1/gstin/27AAACR5055K1Z7*' => Http::response([
                'success' => false,
                'error' => 'Account deactivated',
            ], 403),
        ]);

        $this->getJson('/api/gst/verify/33AAACC1206D1ZN')->assertStatus(503);
        $this->getJson('/api/gst/verify/27AAACR5055K1Z7')->assertStatus(503);

        Http::assertSentCount(2);
    }
}
