# Full Audit Review (2026-05-29)

## Scope

- Backend API: FastAPI endpoints, input handling, security posture
- Frontend: state management, video/image analysis flow, API integration
- Test/Run config: Playwright, Docker, lint/typecheck/pytest/e2e baseline

## Baseline Execution

- Backend test: pass (6 passed)
- Frontend lint: pass
- Frontend typecheck: pass
- Frontend e2e: pass (1 test)
- Dependency audit: npm moderate vulnerabilities detected (2)

## Remediation Status (Implementation Progress)

- Done: CORS default policy hardened (wildcard removed, explicit local origins by default)
- Done: Upload size limit introduced with 413 response (`MAX_UPLOAD_BYTES`, default 10MB)
- Done: Backend tests added for size-limit and CORS preflight behavior
- Done: Playwright backend startup made hermetic via backend `.venv` bootstrap command
- Re-verified: backend tests pass, frontend lint/typecheck/e2e all pass
- Remaining: npm audit moderate vulnerabilities and TypeScript deprecation warning strategy

## Findings

### High

- CORS setting is incompatible with credentialed requests and unsafe for production defaults (Resolved)

- Severity: High
- Evidence: backend/app/main.py lines 14-17
- Detail:
  - `allow_origins=["*"]` and `allow_credentials=True` are configured together.
  - Browsers do not allow wildcard origin with credentials, so cookie/credentialed requests become unreliable.
  - As a production default, wildcard origins are too broad.
- Risk:
  - Frontend integrations requiring credentials may fail unexpectedly.
  - Security posture is overly permissive by default.
- Suggested fix:
  - Restrict origins explicitly via environment variable.
  - Set `allow_credentials=True` only when explicit origin list is used.

- No upload size limit before reading request body fully into memory (Resolved)

- Severity: High
- Evidence: backend/app/main.py lines 31-33 and 49-51
- Detail:
  - Both `/api/analyze/image` and `/api/analyze/frame` call `await ...read()` without size guard.
  - Large payloads can be loaded entirely in memory.
- Risk:
  - Memory pressure and denial-of-service risk from oversized uploads.
- Suggested fix:
  - Add request size checks (header/content-length and stream/read limit).
  - Reject oversized files with 413 response.

### Medium

- Playwright backend startup is not hermetic (depends on global Python env) (Resolved)

- Severity: Medium
- Evidence: frontend/playwright.config.ts line 15
- Detail:
  - E2E config starts backend with `python3 -m uvicorn ...`.
  - This assumes global Python has all dependencies available.
- Risk:
  - CI/local environment variance can break E2E startup.
- Suggested fix:
  - Use project-local virtual environment command, or run backend via Docker Compose service in test profile.

- Known moderate dependency vulnerabilities in frontend tree (Open)

- Severity: Medium
- Evidence: npm audit output (postcss advisory GHSA-qx2v-qp2m-jg93 affecting next dependency chain)
- Detail:
  - `npm audit` reports 2 moderate vulnerabilities (next/postcss chain).
- Risk:
  - Potential exposure depending on runtime usage and affected code path.
- Suggested fix:
  - Evaluate safe upgrade path for Next.js and transitive dependency patching.
  - Re-run audit after version adjustment.

### Low

- TypeScript configuration deprecation warning is present (Open)

- Severity: Low
- Evidence: frontend/tsconfig.json line 20 (`baseUrl` deprecation warning)
- Detail:
  - Current config emits deprecation warning for future TypeScript major version.
- Risk:
  - Future upgrade friction.
- Suggested fix:
  - TS 5.x では `ignoreDeprecations: "6.0"` が無効なため、将来の TS メジャー更新タイミングで移行対応する。

## Test Gaps Observed

- Backend oversized payload handling test added.
- Frontend e2e coverage is currently image-only; no video-file flow and no camera flow e2e.
- Error-path e2e coverage is limited (network/API failure scenarios are not covered).

## Recommended Next Actions

1. Address remaining dependency advisory after evaluating Next.js upgrade path without forced major downgrade.
2. Expand e2e to include video-file, camera, and API failure paths.
3. Plan TypeScript major upgrade timing and deprecation migration.
