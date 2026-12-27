---
paths:
  - "web/**"
---

# Frontend architecture: Next.js

The frontend is a Next.js 16 App Router app in `web`: Cache Components, React, strict TypeScript, Tailwind CSS, next-intl, Zod. `@/*` maps to `src/*`. Zod, React Query, Zustand, and react-hook-form are installed when a feature first needs them.

## Server first

Every component is a Server Component until it needs the browser.

- Read data in async Server Components, inside the feature that shows it.
- Put `'use client'` on the smallest leaf that needs state, effects, or events. Pages and layouts stay on the server.
- Pass Client Components only the fields they render, and pass server-rendered content as `children`.

## Layers

```text
web/src/
  app/[locale]/   routes, layouts, metadata, loading, error, not-found
  app/api/        Route Handlers for client-side queries
  features/       domain UI by domain: features/orders/OrderCard
  components/     app-wide UI: ui/ (primitives), common/, layouts/, modals/
  hooks/          shared client hooks
  stores/         Zustand: client UI state only
  services/       server-only API layer, one folder per API domain
  schemas/        Zod schemas
  i18n/           next-intl config, messages/<locale>.json
  lib/            configured libraries: API client, React Query
  constants/, utils/, types/, styles/
  proxy.ts        locale routing, token refresh
```

Imports go down only, and ESLint enforces it:

```text
app → features → components → hooks → stores → services → lib
```

- `schemas`, `i18n`, `constants`, `utils`, and `types` are open to every layer.
- A feature does not import another feature. Compose them in the page, or move the shared part to `components`.
- Client Components take only types from `services`, through `import type`.
- A library's provider sits next to its setup in `lib/` and is mounted in the layout that needs it.

## Pages and streaming

A page composes features and streams each one:

```tsx
export default function Page({ params }: PageProps<'/[locale]/orders/[id]'>) {
  return (
    <Suspense fallback={<OrderCardSkeleton />}>
      {params.then(({ id }) => (
        <OrderCard orderId={id} />
      ))}
    </Suspense>
  );
}
```

- Give each slow section its own `Suspense` with a skeleton in the shape of the content. Skeletons are visual only (`aria-hidden`, no text), because the skeleton and the content are briefly on the page together.
- Start independent requests in parallel.
- Handle failures with `error.tsx` and missing data with `notFound()`.
- Public pages export `generateMetadata`. The app has `sitemap.ts` and `robots.ts`.
- Use `next/image`, `next/font`, and `Link` from `@/i18n/navigation`.

## Services and caching

Service functions live in `services/<domain>/`, start with `import 'server-only'`, and are the only code that calls the backend. Environment variables are read through `lib/env.ts`. Choose by who the data belongs to:

| Data | How |
|---|---|
| Same for everyone | `publicApi`, with `'use cache'`, `cacheLife`, and `cacheTag` |
| Per user | `userApi`, which sends the user's token. Not cached, streamed in `Suspense` |

```ts
export async function getProduct(id: string) {
  'use cache';
  cacheLife('hours');
  cacheTag(productTags.one(id));
  return publicApi.get<TProduct>(`products/${id}`);
}
```

The cache lives in the memory of one server and starts empty after a restart. Running a second instance needs a shared cache handler first.

## Mutations

Mutations are Server Actions in the component's `actions.ts`. An action:

1. Checks the session.
2. Validates the input with a schema from `schemas/`.
3. Calls a service.
4. Refreshes what changed with `updateTag`.
5. Returns expected errors as data and throws only unexpected ones.

Use `useActionState` for pending and error state, and `useOptimistic` when the result should show at once. Use react-hook-form only for forms with dynamic fields or several steps.

## Client data and state

- React Query is only for data the browser keeps refetching: infinite scroll, live search, polling. Prefetch it on the server and hydrate it. Its queries call a Route Handler in `app/api`, which calls the same service.
- Keep filters, tabs, and pagination in the URL. Use Zustand for UI state shared between distant components.

## Component folder

A component with logic or helpers is a folder. Create only the files it needs:

```text
OrderCard/
  index.ts            re-export only
  OrderCard.tsx       reads data, passes it to the view
  OrderCardView.tsx   markup, conditions, Tailwind classes
  types.ts            IOrderCardProps, IOrderCardViewProps
  actions.ts          Server Actions
  useData.ts          client components: state, derived values, handlers
  useQuery.ts         client components: React Query
  utils.ts            helpers used only here
  components/         child components used only here
  __tests__/
```

Split the view out when it has conditions or logic. The async component only fetches, and the view stays synchronous, so every variant gets a fast test:

```tsx
export async function OrderCard({ orderId }: IOrderCardProps) {
  const order = await getOrder(orderId);
  return <OrderCardView data={order} />;
}
```

Move a helper or child component to a shared layer when a second feature needs it.

## Styling

- Keep Tailwind classes in the `.tsx` and merge them with `cn`.
- `styles.ts` with `cva` is a last resort, for when several variants combine and the inline classes are too hard to maintain.
- Colors come from the design tokens in `styles/globals.css`.

## Translations

- All user-facing text goes through next-intl, including metadata, form errors, and `aria-label`s. Zod messages are translation keys.
- The locale is in the URL: `/en/orders`.
- Translate in Server Components, and pass ready text to Client Components where practical.
- Add a new key to every locale in the same change.

## Naming

- `I` for interfaces, `T` for type aliases, `E` for enums.
- Named exports, except where Next.js requires a default one.
- Handlers receive an id, not the whole entity: `onDelete(id)`.
- Use `unknown` and narrow it where the type is not known, never `any`.

## Tests

| Under test | How |
|---|---|
| `utils`, `schemas`, stores | Vitest |
| Services | Vitest with `fetch` stubbed |
| Server Actions | Vitest with the service stubbed |
| Views, Client Components, `useData` | Vitest and Testing Library |
| Whole pages, async Server Components | Playwright, for the main user flows: Vitest cannot render them |
