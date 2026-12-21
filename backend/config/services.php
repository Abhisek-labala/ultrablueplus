<?php

return [

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'gstin' => [
        'api_key' => env('GSTIN_API_KEY'),
        'base_url' => env('GSTIN_API_BASE_URL', 'https://www.gstinapi.in'),
    ],

    'sms' => [
        'webhook_url' => env('SMS_WEBHOOK_URL'),
    ],

    'whatsapp' => [
        'webhook_url' => env('WHATSAPP_WEBHOOK_URL'),
    ],

];
