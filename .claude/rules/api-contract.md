---
paths:
  - "api/**/adapters/in/http/**"
  - "web/src/services/**"
---

# API contract between api and web

The backend DTOs are the single source of truth for API types. The frontend generates its types from them and never writes them by hand.

1. `api` builds an OpenAPI schema from its DTOs with `@nestjs/swagger` and saves it to `api/openapi.json`, through `pnpm openapi`.
2. `web` turns that file into `web/src/services/schema.d.ts` with `openapi-typescript`, through `pnpm generate:api`.
3. Each service gives the generated types readable names in its `types.ts`:

```ts
import type { components } from '../schema';

export type TOrder = components['schemas']['OrderResponseDto'];
```

- Every endpoint declares its request and response DTOs, so none of its types come out as `unknown`.
- After changing a DTO or a route, regenerate both files and commit them in the same change. Fix the type errors this causes in `web`.
- Generate types only. Services stay hand-written, because they control caching and cookies.
