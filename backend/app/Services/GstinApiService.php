<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Sleep;
use RuntimeException;

class GstinApiService
{
    public const GSTIN_REGEX = '/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/';
    public const MAX_ATTEMPTS = 3;

    /**
     * Normalize and validate a 15-character Indian GSTIN.
     */
    public function normalizeAndValidate(string $gstin): ?string
    {
        $clean = strtoupper(trim($gstin));

        if ($clean === '' || !preg_match(self::GSTIN_REGEX, $clean)) {
            return null;
        }

        return $clean;
    }

    /**
     * Look up a GSTIN via gstinapi.in (?include=profile) with retry on 429/502.
     *
     * @return array{
     *     success: bool,
     *     status: int,
     *     message?: string,
     *     credits_remaining?: int|null,
     *     response_ms?: int|null,
     *     profile_complete?: bool,
     *     data?: array<string, mixed>
     * }
     */
    public function lookup(string $gstin): array
    {
        $cleanGstin = $this->normalizeAndValidate($gstin);
        if ($cleanGstin === null) {
            return [
                'success' => false,
                'status' => 400,
                'message' => 'Invalid GSTIN format. Must be a valid 15-character alphanumeric GSTIN (e.g. 33AAACC1206D1ZN).',
            ];
        }

        $apiKey = (string) config('services.gstin.api_key', '');
        $baseUrl = rtrim((string) config('services.gstin.base_url', 'https://www.gstinapi.in'), '/');

        if ($apiKey === '') {
            Log::error('GSTIN API key is not configured.');

            return [
                'success' => false,
                'status' => 503,
                'message' => 'GST verification service is not configured. Please set GSTIN_API_KEY on the server.',
            ];
        }

        $url = "{$baseUrl}/v1/gstin/{$cleanGstin}";
        $response = null;

        for ($attempt = 1; $attempt <= self::MAX_ATTEMPTS; $attempt++) {
            try {
                $response = Http::withHeaders([
                    'x-api-key' => $apiKey,
                    'Accept' => 'application/json',
                ])
                    ->timeout(15)
                    ->get($url, ['include' => 'profile']);
            } catch (\Throwable $e) {
                Log::warning('GSTIN API request exception', [
                    'gstin' => $cleanGstin,
                    'attempt' => $attempt,
                    'error' => $e->getMessage(),
                ]);

                if ($attempt < self::MAX_ATTEMPTS) {
                    Sleep::for((int) pow(2, $attempt - 1))->seconds();
                    continue;
                }

                return [
                    'success' => false,
                    'status' => 502,
                    'message' => 'Unable to reach GST verification service. Please try again shortly.',
                ];
            }

            $status = $response->status();

            if ($status === 200) {
                $payload = $response->json() ?? [];

                if (empty($payload['success']) || empty($payload['data']) || !is_array($payload['data'])) {
                    return [
                        'success' => false,
                        'status' => 502,
                        'message' => $payload['error'] ?? 'Unexpected response from GST verification provider.',
                    ];
                }

                $creditsRemaining = $payload['credits_remaining'] ?? null;
                $responseMs = $payload['response_ms'] ?? null;

                Log::info('GSTIN API lookup succeeded', [
                    'gstin' => $cleanGstin,
                    'credits_remaining' => $creditsRemaining,
                    'response_ms' => $responseMs,
                    'profile_complete' => (bool) ($payload['profile_complete'] ?? false),
                ]);

                return [
                    'success' => true,
                    'status' => 200,
                    'credits_remaining' => $creditsRemaining,
                    'response_ms' => $responseMs,
                    'profile_complete' => (bool) ($payload['profile_complete'] ?? false),
                    'data' => $payload['data'],
                ];
            }

            // Retry with exponential backoff ONLY on 429 and 502
            if (in_array($status, [429, 502], true) && $attempt < self::MAX_ATTEMPTS) {
                Log::warning('GSTIN API transient error, retrying', [
                    'gstin' => $cleanGstin,
                    'status' => $status,
                    'attempt' => $attempt,
                ]);
                Sleep::for((int) pow(2, $attempt - 1))->seconds();
                continue;
            }

            return $this->mapErrorResponse($cleanGstin, $status, $response->json() ?? []);
        }

        throw new RuntimeException('Unreachable state in GstinApiService::lookup');
    }

    /**
     * Map non-200 HTTP responses from gstinapi.in to user-friendly error payloads.
     *
     * @param array<string, mixed> $body
     * @return array{success: false, status: int, message: string}
     */
    protected function mapErrorResponse(string $gstin, int $status, array $body): array
    {
        $apiError = is_string($body['error'] ?? null) ? $body['error'] : null;

        Log::warning('GSTIN API lookup failed', [
            'gstin' => $gstin,
            'upstream_status' => $status,
            'error' => $apiError,
        ]);

        return match ($status) {
            400 => [
                'success' => false,
                'status' => 400,
                'message' => $apiError ?: 'Invalid GSTIN format. Please verify the 15-character GSTIN.',
            ],
            401 => [
                'success' => false,
                'status' => 503,
                'message' => 'GST verification service authentication failed. Please contact support.',
            ],
            402 => [
                'success' => false,
                'status' => 503,
                'message' => 'GST verification credits are exhausted. Please contact support to top up credits.',
            ],
            403 => [
                'success' => false,
                'status' => 503,
                'message' => 'GST verification account is deactivated. Please contact support.',
            ],
            404 => [
                'success' => false,
                'status' => 404,
                'message' => 'GSTIN not found in the GST database. Please check the number and try again.',
            ],
            429 => [
                'success' => false,
                'status' => 429,
                'message' => 'GST verification rate limit exceeded. Please wait a moment and try again.',
            ],
            502 => [
                'success' => false,
                'status' => 502,
                'message' => 'GST provider is temporarily unavailable. Please try again shortly.',
            ],
            default => [
                'success' => false,
                'status' => 502,
                'message' => $apiError ?: "GST verification failed with upstream status {$status}.",
            ],
        };
    }
}
