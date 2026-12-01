# Free Feature Policy & Security Boundaries

## Core Commitment: 100% Free Creator Studio
Every creator-facing capability in ChatForge Studio is permanently free with:
- Zero subscriptions, pricing tiers, or upgrade popups
- Zero watermarks on PNG, JPG, WebP, Carousel ZIP, Batch ZIP, or Video downloads
- Zero export credit counters or locked sliders
- Full access to all 10 generators, AI Magic Write controls, Video & Timeline studio, Carousel & Batch exporters, Reusable Characters, Multilingual localization, and Project Management

## Legitimate Security & Infrastructure Protections Preserved
Removing commercial paywalls NEVER removes security or anti-abuse safeguards:
1. **XSS & Upload Validation (`src/core/security/validation.ts`)**: Strict image MIME/magic-byte inspection, file size caps, JSON schema checks on import, and HTML escaping.
2. **Authentication & Tenant Isolation (`/api/sync`)**: Cloud sync requires an authenticated workspace bearer token (`>= 24` chars) hashed server-side to isolate each user's synced projects and characters. Never exposes cross-tenant data.
3. **API Key Protection (`/api/ai/magic-write`)**: AI provider credentials remain strictly server-side in environment variables and are never leaked to client bundles.
4. **Abuse & Rate Limiting**: Lightweight per-IP rate limiting and safety filtering prevent impersonation abuse and server overload.
5. **Honest Hardware & Config Reporting**: Browser video capabilities (`detectVideoCapabilities`) report true hardware limits for 4K / 60 FPS without faking output resolution, and AI Magic Write clearly reports missing server API key configuration when unset.
