---
name: webiny-admin-websockets-catalog
description: >
  admin/websockets — 2 abstractions.
---

# admin/websockets

## How to Use

1. Find the abstraction you need below
2. You MUST read the source file to get the exact interface and types!
3. Import: `import { Name } from "<importPath>";`
4. Use cases and repositories return `Promise<Result<T, E>>`: check `result.isFail()`, then narrow `result.error` with `result.error.is("<code>")`. Domain error classes use the backend's codes, and a missing record fails with its domain's NotFound error (never `Result.ok(null)`)
5. Gateways throw only `GatewayError` (GraphQL gateways use `unwrapGraphQLResponse`). Repositories wrap it with `Result.fail(DomainError.from(error))`, so errors interfaces end in `domain: DomainError` and the gateway's error is the `DomainError`'s `reason`. `Result`, `BaseError`, `DomainError`, `GatewayError` and `unwrapGraphQLResponse` come from `webiny/admin`
6. See the `webiny-admin-architect` skill for implementation patterns

## Abstractions

---

**Name:** `useWebsockets`
**Import:** `import { useWebsockets } from "webiny/admin/websockets"`
**Source:** `@webiny/app-websockets/hooks/index.ts`

---

**Name:** `WebsocketEventHandler`
**Import:** `import { WebsocketEventHandler } from "webiny/admin/websockets"`
**Source:** `@webiny/app-websockets/events/abstractions.ts`
**Description:** Handlers registered against this abstraction receive EVERY incoming websocket message
(published as a `WebsocketEvent` by the websockets→EventPublisher bridge in

---
