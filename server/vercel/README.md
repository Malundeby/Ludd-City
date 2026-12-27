# Vercel deployment candidate — NOT deployed
Use a separate Vercel project linked to Malundeby/Ludd-City, with root directory
`server/vercel` and "Include source files outside of the Root Directory" enabled
because handlers share rules from the parent repository. Preserve the existing
family homepage; do not change its API, environment variables or routing.
Set server-only envs (never VITE_): DATABASE_URL (pooled URL for ludd-city-dev),
LUDD_LOGIN_PEPPER (32+ random chars), LUDD_ALLOWED_ORIGIN (exact Pages origin).
The first live deployment is a development API only. Verify host's trusted IP
header and rate limiting, run tests with isolated test accounts, verify CORS and
replay, then seek acceptance before production promotion. No anonymous signup.

Official docs checked:
https://vercel.com/docs/headers/request-headers
https://vercel.com/docs/functions/functions-api-reference
https://vercel.com/docs/functions/runtimes/node-js

The package install is a separate step; it is deliberately not a dependency of
the static Pages build. The lockfile is committed; validate the server-package check and actual dev API integration before deploying to production.
