---
paths:
  - "api/**"
---

# Backend architecture: NestJS, hexagonal

The backend is a NestJS app in `api`, built as ports and adapters. Business logic sits in the middle and knows nothing about NestJS, HTTP, or the database.

## Module layout

Each business capability is one module:

```text
api/src/modules/orders/
  domain/                      entities, value objects, domain errors
  application/
    ports/                     what the use cases need: OrderRepository, PaymentGateway
    use-cases/                 one class per use case: PlaceOrder
  adapters/
    in/http/                   controllers, request and response DTOs, error mapping
    out/persistence/           repository implementations, ORM models, mappers
    out/payments/              clients for external services
  orders.module.ts             wiring only
```

## Dependency rule

Imports point inward: `adapters` → `application` → `domain`.

| Layer | May import |
|---|---|
| `domain` | Its own files only |
| `application` | `domain`, its own ports |
| `adapters` | `application`, `domain`, NestJS, ORM, SDKs |
| `*.module.ts` | Everything in its module |

`domain` and `application` are plain TypeScript: no `@nestjs/*`, no decorators, no ORM, no `process.env`.

## Ports and wiring

- A use case is the inbound port. Controllers, queue consumers, and cron jobs call it and hold no business logic.
- An outbound port is an abstract class in `application/ports`, named for what the application needs (`OrderRepository`), with methods in domain terms. The adapter is named for its technology (`PrismaOrderRepository`).
- The abstract class doubles as the injection token. Use cases carry no decorators, so the module builds them with a factory:

```ts
@Module({
  controllers: [OrdersController],
  providers: [
    { provide: OrderRepository, useClass: PrismaOrderRepository },
    {
      provide: PlaceOrder,
      useFactory: (orders: OrderRepository) => new PlaceOrder(orders),
      inject: [OrderRepository],
    },
  ],
})
export class OrdersModule {}
```

## Boundaries

- Validate input shape in the HTTP DTO. Enforce business rules in the domain.
- Map at the edge: ORM models stay in `out/persistence`, DTOs stay in `in/http`, and ports accept and return domain types.
- The domain throws domain errors. The HTTP adapter turns them into status codes.
- One module reaches another through an outbound port of its own, whose adapter calls a use case the other module exports.

## Database: Prisma

- The project is on Prisma 7 with PostgreSQL. Prisma 8 has a different client and migration workflow, so follow the v7 docs (`prisma.io/docs/orm/v7`).
- Models live in `prisma/schema.prisma`. After changing one, run `pnpm db:migrate --name <change>` and commit the migration. Applied migrations are never edited; add a new one.
- `PrismaService` is injected only in `adapters/out/persistence`. The generated client in `src/generated` is not committed; `pnpm install` creates it.

## Security defaults

- `configureApp` sets helmet, CORS, and the global `ValidationPipe`. HTTP tests call it too, so they see the same behaviour as production.
- Every DTO property needs a `class-validator` decorator: a request with an undeclared field answers 400.
- Every route is rate limited per client IP. Tighten sensitive routes, such as login, with `@Throttle`.
- `X-Forwarded-For` is trusted only from the same machine. When a proxy or `web` runs on another host, add its address to `trust proxy`.

## Tests per layer

| Layer | Test |
|---|---|
| `domain`, `application` | Unit tests with in-memory implementations of the ports, no NestJS testing module |
| `adapters/out` | Integration tests against the real technology, such as the disposable PostgreSQL from `test/start-postgres.ts` (needs Docker) |
| `adapters/in` | HTTP tests through the NestJS app: validation, status codes, error mapping |
