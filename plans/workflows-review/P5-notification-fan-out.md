# P5 — Notification fan-out in the review request

Rules: `no-stateless-private-methods`, `no-free-standing-helpers`, `one-class-per-file`,
`no-backwards-compat`.

**DECISION NEEDED** (section 2): keep notifications in the request, or move them to a background task.

Order: last, after P3 and after O2 and O7. O2 turns the `domain/notifications` helpers the handlers
use into objects. O7 part F changes `ReviewSaver.ts:82` (`forEachWithConcurrency` →
`ConcurrencySlots`). P4 lands first: it removes most of the pool cost before this plan is measured.

## 1. Problem (re-checked)

**Holds:** notifications run synchronously in the saving request.

- `ReviewSaver.save` publishes each fact and awaits it (`api-workflows/src/features/review/ReviewSaver/ReviewSaver.ts:129-133`).
  `EventPublisher.publish` awaits each handler in turn (`api-core/src/features/eventPublisher/EventPublisher.ts`, the `for … await handler.handle(event)` loop).
- The review event handlers in the repo are all notification handlers:
  - 11 under `api-workflows/src/features/notifications/handlers/`
  - 2 in `notifications-integrations/src/api/workflows/`
  - `grep -rln "Review[A-Za-z]*EventHandler.createImplementation" packages/*/src`
- `ReviewNotifierService.notify` (`notifications/ReviewNotifierService/ReviewNotifierService.ts`) then
  runs three channels **one after another**:
  - **Websocket** (`:83-111`): one send per delivery, through `ReviewWebsocketSender`, which already
    runs in parallel batches of 10, one `listConnections` and one send per recipient
    (`ReviewWebsocketSender.ts:51-59`).
  - **Sinks** (`:117-125`): the inbox writes one record per recipient, 5 at a time
    (`notifications-integrations/src/api/workflows/WorkflowReviewRequestedNotificationSink.ts:57`).
  - **Transports** (`:128-233`): link lookups, then mail at one SES call per 50 BCC
    (`NotificationTransport/MailNotificationTransport.ts:50-57`).
- Before those channels run, there is one user list and one read check per recipient
  (`ReviewRecipientReadFilter.ts:47,69`, which is P4). For pool steps, `listPool` runs the same check
  first.

**Wrong in the finding:** there is no notifications background task. `ReviewNotificationsBackgroundTask.test.ts`
tests notifications sent from inside the existing **step-run** task (an AI or automation step
deciding), not a notifications task. No source file has that name.

**Dropped:** "batch websocket lookups by `identityId_in`". `WebsocketsListConnectionsUseCase` filters
by one `identityId` only (`api-websockets/src/features/ListConnections/abstractions.ts:7`,
`ListConnectionsUseCase.ts:32-33`, `registry.listViaIdentity`). That is an api-websockets change, and
the sender already runs these lookups in parallel.

Cost after P4, as rough round-trip counts (estimates, not measured):

- One owner: about 8 round trips.
- A pool of 20: about 4 for the read checks, 4 websocket, 4 inbox and 1 mail, plus links. All in
  sequence, about 15.
- A pool of 200: about 140.

## 2. Approach — DECISION NEEDED

- **(a) Recommended: keep the work in the request and run the three channels concurrently.** In
  `ReviewNotifierService.notify`, after the read filter, await websocket, sinks and transports
  together. They are independent: they share only `readableDeliveries` and `usersById`, read-only,
  and each one already catches everything (R87). The request then pays the slowest channel, not the
  sum: a pool of 20 drops from about 15 round trips to about 8. Nothing becomes eventual, and no new
  infrastructure is added. Trade-off: the cost still grows with pool size (O(N/10) round trips).
- **(b) One background task per save** with input `{ review: saved, facts }`. The task publishes the
  facts, so the request pays one task trigger whatever the pool size. Costs:
  - Notifications and live-change websocket frames arrive seconds late (task start on AWS).
  - A task record and run per review save, and those records accumulate unless background-tasks
    cleans them up (not checked).
  - Ordering across two saves in one request is lost.
  - An extension's review-event handler can no longer fail the request; today handler exceptions
    propagate (`ReviewSaver.ts:125-128`).
  - The end-to-end tests over the real saver (`ReviewNotifications.test.ts`, the step-run task test,
    the notifications-integrations tests) must run the triggered task.

  Pick (b) if pools of 50 or more are expected.

- (c) Leave as is.

## 3. Steps (option a)

Paths under `packages/workflows/src/api/features/notifications/ReviewNotifierService/`.

1. `ReviewNotifierService.ts`: split `notify` after `readableDeliveries` is built (`:74`) into three
   private methods, each holding today's code unchanged:
   - `sendWebsockets(params, readableDeliveries)`: `:83-111`
   - `keepInSinks(params, readableDeliveries)`: `:117-125`
   - `sendTransports(params, readableDeliveries, usersById)`: `:128-233`, including its outer try/catch

   Each reads `this` (sender, sinks, transports, logger), so `no-stateless-private-methods` holds.
   `notify` ends with

   ```ts
   // The channels are independent and none rejects (R87): the request waits for the slowest.
   await Promise.all([
     this.sendWebsockets(params, readableDeliveries),
     this.keepInSinks(params, readableDeliveries),
     this.sendTransports(params, readableDeliveries, usersById)
   ]);
   ```

   Within each channel the order stays as it is: transports in step order (R192), sinks in
   registration order.

2. No other file changes.

For option (b), write a new plan. It needs a task definition and handler in
`features/notifications/ReviewEventsTask/`, using the definition-plus-handler exception in
`one-class-per-file`. `ReviewSaver` would trigger it in place of `:129-133`, and `createEvent`
(`:141-168`) would move to the handler. Test runs would also need a way to execute the task. That is
too large to fold in here.

## 4. Tests

- `packages/workflows/__tests__/api/notifications/ReviewNotifierService.test.ts`: the existing order
  assertions are within transports only (`:580`, `:724`), and they stay. Add one case to the
  transports/channels `describe`: a websocket sender, a sink and a transport that each wait on a
  shared deferred promise. `notify` resolves only after all three start, which proves they overlap.
  Without the change this case deadlocks, so give it a short `vi` timeout.
- `ReviewNotifications.test.ts` (end-to-end over the real saver) passes unchanged.
- No new files.

## 5. Risks and out of scope

- **A decorator that rejects.** Each channel keeps its own outer catch, so one failing channel
  can't reject the `Promise.all`. Keep the catches as they are.
- **Load spike.** With a pool, websocket, inbox and mail now run at the same time. Each is still
  bounded by its own batching.
- **Out of scope:** option (b), websocket `identityId_in` (api-websockets), and the read-check cost (P4).

## 6. Verification

```bash
yarn build -p @webiny/api-workflows --safe-replace 2>&1 | tail -30

WEBINY_STORAGE=sql yarn test packages/workflows/__tests__/api/notifications/ReviewNotifierService.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/workflows/__tests__/api/notifications/ReviewNotifications.test.ts 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/workflows/__tests__/api/notifications/ReviewNotificationsBackgroundTask.test.ts 2>&1 | tail -50
```

## Review corrections (apply these; they override the text above)

1. Use `const settled = await Promise.allSettled([...]);` then throw the first `rejected` reason (not `Promise.all`): the websocket and sink channels catch per send only, so with `Promise.all` one rejection returns the request while other channels still run unawaited. Today a rejection reaches the request (`ReviewSaver.ts:132-136`); `allSettled` keeps that and lets every channel finish. Update the risk bullet.
2. Code comment: "Each channel catches per send (R87); a rejection is rethrown after all three settle."
3. `ReviewNotifierService.test.ts:1154-1161` asserts log order across channels; with concurrency `UNKNOWN_TRANSPORT_TEXT` comes first. Compare sorted lists there.
4. Line refs: the publish loop is `ReviewSaver.ts:132-136`, `createEvent` at `:144`; O7 part F has landed.

## Owner decision (2026-12-14)

(b): move notifications (websocket, sinks, transports) to a background task per save. Concurrent fan-out in the request is rejected: DynamoDB limits concurrent reads/writes, so unbounded parallel calls are not acceptable.
