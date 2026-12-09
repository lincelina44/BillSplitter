# OCR security remediation

Audit baseline: `28a2232`. Addresses T-01, T-02 and T-05 from the STRIDE threat register.

## Configuration
Use Node.js 22+ (built-in fetch and AbortSignal.timeout). Keep existing database, Vision and Gemini settings in server/.env. Add the same Supabase project URL and publishable key used by the frontend:

```dotenv
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_PUBLISHABLE_KEY=YOUR_EXISTING_PUBLISHABLE_KEY
```

In root .env, add your own trusted HTTPS OCR server/tunnel origin:

```dotenv
EXPO_PUBLIC_OCR_API_URL=https://YOUR_TRUSTED_OCR_HOST
```

Do not send access tokens to a tunnel you do not control. Never commit real credentials or tokens. Restart Express and Expo after changing env variables. Sign in before scanning; manual entry remains available.

## Changes
- Verify the user's bearer access token against Supabase Auth /user before Multer handles files or OCR runs. Fail closed if authentication is unavailable.
- Fixed-window limits: 10 requests per authenticated account per minute; 120 token verification attempts per server process per minute. Excess requests return 429 and Retry-After. These are demonstration defaults, not a production distributed quota; limits reset on restart, can allow bursts at window boundaries, and the shared global budget can be exhausted. Add edge throttling, shared limits, concurrency controls and cloud quotas for production.
- Remove raw OCR text and raw OCR error response logging in the client and use generic OCR/AI error logs in the server. Receipt text still flows to OCR and AI services and is shown to users. No claim that all app logs are sanitized.
- Keep existing 8 MiB size limit. File content validation, diagnostic route hardening, secure session storage and database policy verification remain separate work.

## Automated checks (no credentials or paid API requests)
From server/ run `node --test ocrSecurity.test.js`. These tests use mocked authentication and middleware request/response objects; they do not verify live Express routing or external services.

## Authorized local integration retest
Start backend with `node index.js` in server/; start Expo with `npx expo start --clear` from root. Use synthetic receipts and test accounts. Verify missing token receives 401, malformed/expired token receives 401, valid signed-in scanning works, and repeated test requests receive 429. Avoid paid OCR calls: use authenticated requests without a file to check throttling (400 until 429) in your local environment. Check logs contain no raw receipt text, and confirm manual splitting and balance/payment screens still work. Capture redacted evidence and record actual results and commit ID. Do not claim live tests passed until performed.
