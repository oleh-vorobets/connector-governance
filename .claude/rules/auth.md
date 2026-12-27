---
paths:
  - 'api/**/auth/**'
  - 'web/src/proxy.ts'
  - 'web/src/lib/api/**'
  - 'web/src/**/*auth*/**'
---

# Authentication: JWT

The backend issues two tokens. The Next.js server keeps them in cookies and is the only client of the backend; the browser never calls `api` directly and never sees a token.

| Token   | Lifetime   | Stored by `web` in                          |
| ------- | ---------- | ------------------------------------------- |
| Access  | 15 minutes | `httpOnly`, `Secure`, `SameSite=Lax` cookie |
| Refresh | 30 days    | `httpOnly`, `Secure`, `SameSite=Lax` cookie |

## Backend

- Login and refresh return both tokens in the response body. Requests carry the access token as `Authorization: Bearer`.
- The backend is the only place that verifies tokens and decides access.
- Each refresh rotates the refresh token. Store only its hash, so a session can be revoked.
- Accept the previous refresh token for 30 seconds after rotation, because parallel requests can arrive with it. Reuse after that revokes the session.

## Frontend

- `proxy.ts` refreshes tokens before rendering, because Server Components cannot set cookies. It reads only the expiry of the access token.
- When the access token is missing or expires within a minute, and there is a refresh token, `proxy.ts` gets a new pair and writes it twice: to the response, for the browser, and to the forwarded request, for the current render.
- When the API refuses the refresh token, it clears both cookies. Pages that need a session redirect to login; Route Handlers answer 401.
- When refresh fails for any other reason, such as an outage or a rate limit, it keeps the cookies: a short failure must not sign anybody out.
- The `proxy.ts` matcher covers pages and `app/api`, so Route Handlers and Server Actions get a fresh token too. Locale routing applies to pages only.
- `userApi` in `lib/api` reads the access cookie and sends it as the bearer token. It also forwards the visitor's `X-Forwarded-For`: without it the backend sees every visitor as one client, and they share one rate limit.
