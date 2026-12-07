# Production deployment checklist

Status date: 2026-12-07. This is a verification checklist; no hosting setting or deployment was changed by this audit.

## Vercel

- Confirm the project root is `frontend/`, framework is Vite, build command is `npm run build`, and output is `dist`.
- Set the build-time variable `VITE_API_BASE_URL` to the confirmed Render service origin. The repository's intended API host and the frontend example use `https://crediscope-api.onrender.com` (no hyphen between `credi` and `scope`); the alternate hostname `https://credi-scope-api.onrender.com` returned HTTP 404 during this audit. Confirm the correct service URL in Render before changing Vercel.
- Set the variable for Production and Preview only when those environments should call the same backend. This variable is embedded at frontend build time, so changing it requires a Vercel rebuild/deployment.
- Do not put credentials or private tokens in `VITE_*` variables; browser-visible frontend variables are public.
- Verify the deployed build's browser network requests and CORS preflight after Render is healthy.

## Render

- Confirm service name and origin, root directory `backend`, Python `3.12.11`, build command `pip install -r requirements.txt`, and start command `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
- Use `/health/live` for process liveness. Use `/health/ready` for readiness; it returns 503 when MongoDB is unconfigured/unavailable or model artifacts fail verification.
- Set `CORS_ORIGINS` to an explicit comma-separated list including `https://credi-scope-mu.vercel.app`; omit quotes, trailing paths, and wildcard origins. Source parsing tolerates surrounding quotes/whitespace, but the deployed value should remain unambiguous.
- Store `MONGODB_URI` only as a Render secret. Verify `MONGODB_DATABASE` matches the intended staging/production database; do not silently replace `crediscope_staging` with `crediscope` or vice versa.
- Confirm model and SHAP directories exist in the deployed checkout and startup logs report artifact verification. Logs must not include URI values, credentials, or borrower inputs.

## MongoDB Atlas and security

- Confirm the Atlas IP access list permits the Render egress path, TLS is supported, credentials are current, and the database role can ping, read/write required collections, and create the named indexes.
- Use a dedicated staging database for the gated round-trip tests. Never use production data for write tests and do not drop collections.
- Rotate the previously exposed MongoDB credential if this has not already been completed.
- This backend has no authentication/authorization. Do not make history/delete endpoints publicly accessible until an access-control design is implemented and reviewed.

## Current verification limits

- Vercel homepage returned HTTP 200. The hyphenated Render host returned 404; the no-hyphen host timed out twice. Render dashboard settings, production CORS, Atlas connectivity, and production data persistence remain unverified.
- Do not claim deployment success or trigger a deployment based solely on these local checks.
