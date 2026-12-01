# Implementation Gap Analysis (Transition to 100% Free Pro-Equivalent Studio)

## 1. Artificial Paywalls & Locks Found in Current Codebase
- `src/core/billing/entitlements.ts` & `src/core/billing/plansConfig.ts`:
  - `activePlan` defaults to `'free'`, causing `hasFeatureAccess(...)` to return `false` for all 14 Pro capabilities.
- `src/components/studio/StudioTopBar.tsx`:
  - Displays `header-upgrade-pro-btn` ("Pro" crown button) opening `PremiumUpgradeModal`.
- `src/components/studio/StudioModals.tsx`:
  - Gates `3x` image scale (`advanced_rendering`), `Carousel Set` (`carousel_export`), `Batch PNG ZIP` (`batch_png_export`), `Video Export` (`video_export`), `4K` (`video_4k_export`), `60 FPS` (`video_60fps_export`), `Cloud Sync` (`cloud_project_management`), and `Character Library` (`reusable_character_library`).
- `src/components/studio/VideoTimelineBar.tsx`:
  - Gates `Export Video`, `4K`, and `60 FPS` behind `openUpgradeModal`.
- `src/components/studio/LeftEditorPanel.tsx`:
  - Gates AI conversation writing behind `openUpgradeModal('ai_conversation_generator')`.
- `src/components/studio/StudioWorkspace.tsx`:
  - Mounts `PremiumUpgradeModal`.

## 2. Functional Gaps to Implement Completely for Free
1. **AI Magic Write**: Replace paywall stub with a real server-side Route Handler (`/api/ai/magic-write`) with provider abstraction (`OPENAI_API_KEY` / `GEMINI_API_KEY`), strict safety validation, rate limiting, full modal controls (platform, scenario, participants, length, tone, language, style, context), and explicit server configuration reporting when unconfigured.
2. **Carousel Export + ZIP**: Implement pure-TypeScript ZIP archive generation (`src/core/export/zipBuilder.ts`) and coordinated multi-slide creation, editing, previewing, and `.zip` PNG export.
3. **Batch PNG Export + ZIP**: Implement batch queue selector (saved projects, starter templates, device/appearance variations) with progress bar, failed-item reporting, and `.zip` download.
4. **Reusable Character Library**: Add `CharacterProfile` schema, IndexedDB `characters` store (`DB_VERSION = 3`), Characters tab in `LeftEditorPanel`, CRUD + Duplicate + Import/Export JSON + Apply to Conversation.
5. **Video & Animation Enhancements**: Unlock MP4/WebM for free, add `1440p`, `24 FPS`, `16:9` aspect ratio, transition effects (`fade`, `slide`, `none`), custom duration, `AbortSignal` cancellation (`Cancel Rendering`), and preview player.
6. **Multilingual Expansion**: Add `Japanese (ja)`, `Turkish (tr)`, and `Simplified Chinese (zh-CN)` to reach all 11 required languages alongside Arabic RTL & Unicode rendering.
7. **Authenticated Isolated Cloud Sync**: Implement `/api/sync` with Bearer token hashing & per-owner isolation for cross-device project and character sync.
