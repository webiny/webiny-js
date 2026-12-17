# P5 — Notification fan-out in a background task

Rules: `no-stateless-private-methods`, `no-free-standing-helpers`, `one-class-per-file`, `no-backwards-compat`,
`reach-abstractions-through-the-namespace`.

Order: after P4, P14, O2 and O7 (all landed). Owner decision (2026-12-14): option (b). Concurrent fan-out in the
request is rejected because DynamoDB limits concurrent reads and writes. The old option (a) steps are removed.
Rewritten 2026-12-15 against the consolidated packages (`packages/workflows/src/api`).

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

## 2. Approach

One private background task per review save delivers every notification: websocket frames (`workflows.notification`
and the silent `workflows.reviewChanged`), sinks (the inbox) and transports (e-mail).

- The facts are **still published in the request** (`ReviewSaver.ts:132-136`). Activity log and project handlers stay
  synchronous.
- The notification handlers stop subscribing to `Review*EventHandler`. They implement one new abstraction,
  `ReviewNotificationHandler` (`handle({ review, fact })`), which only the task calls.
- `ReviewSaver` triggers the task once per save with `{ review: saved, facts }`. The request pays about 3 round trips
  (task create, transport send, task update: `BackgroundTaskService.ts:101,112,132`), whatever the pool size.
- Inside the task nothing runs more concurrently than today: facts one at a time, handlers one at a time, channels
  one at a time (`ReviewNotifierService.ts:83-233`); batches unchanged (read checks 10, `CandidateReadAccess.ts:35`;
  websocket 10, `NOTIFICATION_SEND_CONCURRENCY`; inbox 5, `WorkflowReviewRequestedNotificationSink.ts:12`; user lists
  in sequential chunks, `NotificationRecipientService.ts:72-80`; one mail per 50 BCC, sequential,
  `MailNotificationTransport.ts:50-57`).

Main trade-off: notifications arrive seconds later, and two quick saves of one review can deliver out of order.

Not chosen: re-publishing the facts inside the task — the activity log handlers would run again (double records) and
every project handler would move off the request.

## 3. What moves, what stays

Stays in the request, in this order (`ReviewSaver.save`):

1. Persist (`:52-70`), assignment records (`:78-112`), target sync (`:115-126`). Unchanged.
2. **New:** trigger the notification task — after the sync (the task's read checks see the synced target), before the
   publish loop (a project handler that throws cannot cancel notifications for a saved review). Triggered whether or
   not the sync failed (R16).
3. Publish every fact through `EventPublisher` (`:132-136`); handler exceptions still propagate. Remaining
   subscribers: activity log (12 `Record*` handlers; history, per-save correlation id, never throws —
   `ReviewActivityRecorder.ts:43,47-52`) and project handlers.
4. Per-request caches (`CandidateReadAccess` identities, `ReviewTeamLoader`) are no longer shared between routing in
   the request and read checks in the task; the task loads its own (more reads, outside the request).

Moves to the task: the 11 handlers in `features/notifications/handlers/` (7 notifying, 4 `*ChangeNotifications`) and
`notifications-integrations/src/api/workflows/WorkflowApprovedNotificationHandler.ts`,
`WorkflowRejectedNotificationHandler.ts`. Sinks and transports move with them. ai-powerups adds no sink.

Websocket "review changed": the actor never gets the frame for their own action (`NotificationRecipients.ts:10-21`),
their editor uses the mutation response. Other participants refetch when it arrives
(`admin/review/mounting/ReviewChangeMessageHandler.ts`), now seconds later.

Delivery is still evaluated at delivery time: read checks read the target when the task runs (a target deleted
meanwhile fails closed); pool availability uses the fact time (`ReviewStepReachedNotifications.ts:71`).

## 4. Task design

**Definition** (precedents `SendPasswordResetCodeTask.ts:47-52`, `AiImageEnrichmentTask.ts:134-141`): id
`workflowsReviewNotifications`, `isPrivate: true` (hidden, refused by GraphQL `triggerTask`), `maxIterations: 1`,
`databaseLogs: false`, `selfCleanup: "always"` (the record holds the review snapshot; it never stays behind).

**Input:** `ReviewNotificationsTaskInput { review: ReviewData; facts: ReviewFact[] }` — the same plain-JSON objects the
events carry. Stored as the task entry's `json` field (`TaskPrivateModel.ts:24`); only the task id travels through
Step Functions (`backgroundTask/definition.ts:50-56`), so the 256 KB limit does not apply; the DynamoDB 400 KB item
limit is only reached by a review already near it. Rejected: `{ reviewId, facts }` + re-read (later state, one more
read). No input validation (private, only `ReviewSaver` triggers it).

**Identity, tenant, locale:** triggered under the save-time identity (no `withIdentity` switch; in the step-run task
that is already the requester, `WorkflowStepRunTaskHandler.ts:119-121`). The runner restores `task.createdBy`
(`TaskControl.ts:88-96`) and runs under `withoutAuthorization` (`TaskManager.ts:120`), matching today's notification
lookups; read checks switch authorization back on per user (`CandidateReadAccess.ts:200-201`). The actor always comes
from `fact.actor`. Tenant from the event's tenant scope (`BackgroundTaskLambdaHandler.ts:31-32`; standalone
`RecoverTasksHandler`). No locale dependency.

**Retries and idempotency (at most once):** AWS Step Functions has no `Retry` (`definition.ts:58-63`); standalone
recovery repeats an interrupted iteration (`RecoverTasksHandler.ts:62-69`). With `maxIterations: 1` a second run ends
at the max-iterations guard (`TaskManager.ts:52-59,72`) before `run`; a finished task is refused
(`TaskControl.ts:146-170`). E-mails are never sent twice; mails of an interrupted run are lost (as the password-reset
task).

**Long pools:** no continuation. Lambda timeout 900 s (`ApiBackgroundTask.ts:32`); a pool of 200 is ~140 sequential
round trips (seconds). Before each fact: `controller.runtime.isAborted()` → `aborted`;
`controller.runtime.isCloseToTimeout(30)` → log skipped fact types, return an error with a fixed message.

**Failure logging:** a failed or throwing trigger is logged (`ErrorLogFields`, `reviewId`, "Could not start the review
notifications task.") and never fails the save (precedent `AiImageEnrichmentAfterCreateHandler.ts:21-31`, R196). In
the task each handler call is wrapped: a throw is logged ("A workflow notification handler failed.", code and name
only) and the rest still run. The task's error output carries a fixed message and code only.

**License:** definition, trigger and handlers register inside `ReviewNotificationsFeature`, behind
`advancedPublishingWorkflow` (`WorkflowsFeature.ts:89-103`). A lapsed license between trigger and run fails the task
("no definition"), as for the step-run task.

## 5. Steps

Paths under `packages/workflows/src/api/` unless stated.

1. `features/notifications/shared/constants.ts`: `REVIEW_NOTIFICATIONS_TASK_DEFINITION_ID = "workflowsReviewNotifications"`,
   `REVIEW_NOTIFICATIONS_TIMEOUT_MARGIN_SECONDS = 30`.
2. `features/notifications/ReviewNotificationHandler/{abstractions,index}.ts`: `handle(params: { review: ReviewData;
   fact: ReviewFact }): Promise<void>`; namespace `Interface`, `Params`. Runs only in the task; must catch its own
   errors (R87); called for every fact, returns early on other types.
3. The 11 handlers: `implements ReviewNotificationHandler.Interface`, `ReviewNotificationHandler.createImplementation`;
   `handle` starts with `if (fact.type !== "<type>") { return; }`; bodies unchanged. `feature.ts` registrations stay.
4. `notifications-integrations/src/api/workflows/WorkflowApprovedNotificationHandler.ts`,
   `WorkflowRejectedNotificationHandler.ts`: same change, import from
   `@webiny/workflows/api/features/notifications/ReviewNotificationHandler/index.js`. No shim.
5. `features/notifications/ReviewNotificationsTask/`: `types.ts`; `ReviewNotificationsTaskDefinition.ts`;
   `ReviewNotificationsTaskHandler.ts` (deps `[ReviewNotificationHandler, { multiple: true }]`, `Logger`; loop facts
   with the abort/timeout checks, each handler in try/catch in registration order, `controller.response.done()`);
   `feature.ts` (definition only); `index.ts`; import `@webiny/background-tasks/api/features/TaskController/augmentation.js`.
6. `features/notifications/ReviewNotificationTaskTrigger/`: `trigger(params: { review; facts }): Promise<void>`, never
   rejects, no facts → no call; implementation via `TaskService.trigger({ definition, name: "Workflow review
   notifications", input })`, logs on fail/throw. Deps `TaskService`, `Logger`.
7. `features/notifications/feature.ts`: register the trigger and task features.
8. `features/review/ReviewSaver/ReviewSaver.ts`: dependency `ReviewNotificationTaskTrigger`; between the sync and the
   publish loop `await this.notificationTrigger.trigger({ review: saved, facts });`; rewrite the comment above the loop.
9. Doc comments that call notifications event handlers: `ReviewNotifierService/abstractions.ts`,
   `ReviewChangeNotifierService/abstractions.ts`, `review/shared/events.ts`.
10. Check: `grep -rn "EventHandler" packages/workflows/src/api/features/notifications
    packages/notifications-integrations/src/api/workflows` prints nothing.

## 6. Tests

Helpers in `packages/workflows/__tests__/api/__helpers/`: `FakeTaskController.ts` generic over the input;
`InlineReviewNotificationTaskTrigger.ts` (JSON round-trip of the input, resolves the task handler, runs it with the
fake controller inside `withoutAuthorization`); `handler.ts` `createContextHandler` gets
`notificationTasks: "inline" | "queued"` (default `"inline"`, registered after `WorkflowsFeature` — last registration
wins), so `ReviewNotifications.test.ts` and `ReviewNotificationsBackgroundTask.test.ts` keep their assertions.

New: `notifications/ReviewNotificationsTask.test.ts` (order, every handler gets every fact, a throwing handler is
logged and the rest run, abort, close-to-timeout, definition values); `notifications/ReviewNotificationTaskTrigger.test.ts`
(queued: one trigger with `{ review, facts }` and current identity; no facts no trigger; fail/throw logged);
one queued case in `ReviewNotifications.test.ts` (nothing sent before the task runs); `review/ReviewSaver.test.ts`
(trigger once per save after sync and before the first event; not on failed save; still on failed sync; a failing
trigger leaves `Ok`).

Changed: the 11 handler tests call `handler.handle({ review, fact })` (+1 case each: another fact type makes no call);
`ReviewNotificationsFeature.test.ts` asserts `resolveAll(ReviewNotificationHandler)` has the 11 and no notification
handler remains on `Review*EventHandler`; `registration.test.ts` adds the definition id;
`notifications-integrations/__tests__/workflows/reviewDecisionNotifications.test.ts` resolves through the new
abstraction. Containers with their own `FakeTaskService` would record an extra task: register a no-op trigger in
`workflows-cms/__tests__/api/__handler/context.ts`, `ai-powerups/__tests__/__helpers/createAiStepContext.ts`,
`workflows-wb/__tests__/api/wrappers/restartReviewStep.test.ts`, `workflows-wb/__tests__/api/graphql/pageRestart.test.ts`.

## 7. Risks and out of scope

- Out-of-order delivery across quick saves; lost notifications on trigger failure or interrupted run (logged; at most
  once by design); one more task per save (`CancelTargetReviews` triggers one per cancelled review, sequentially).
- Extension contract change: a project subscribed to `Review*EventHandler` for notifications keeps running in the
  request; to run in the task it implements `ReviewNotificationHandler`. No shim.
- Not verified: OpenSearch indexing of task entries (input size); mailer throttling with many tasks at once.
- Out of scope: batching websocket lookups, batch sizes, read-check cost (P4, P14).

## 8. Verification

Builds of `@webiny/workflows`, `@webiny/notifications-integrations`; the new and changed test files on `ddb` and `sql`
(the handler tests one file at a time); full `workflows`, `workflows-cms`, `workflows-wb`, `ai-powerups`,
`notifications-integrations` suites on sql. Deployment: request a review — the reviewer gets e-mail and toast a few
seconds later; request latency no longer grows with pool size.

## Open owner questions (2026-12-15)

1. Batch sizes inside the task: keep 10/10/5, or lower now that latency does not matter?
2. At-most-once delivery (no continuation; facts skipped and logged past the 900 s budget) — OK?
3. Trigger after the target sync and before in-request event publishing (notifications go out even if a project
   event handler throws afterwards) — confirm.
4. Out-of-order delivery across two quick saves — acceptable?
5. A save with no notifying fact (e.g. only `overridden`) still triggers a task — skip those or keep it simple?

## Previous review corrections and owner decision (option (a) era, kept for history)

## Review corrections (apply these; they override the text above)

1. Use `const settled = await Promise.allSettled([...]);` then throw the first `rejected` reason (not `Promise.all`): the websocket and sink channels catch per send only, so with `Promise.all` one rejection returns the request while other channels still run unawaited. Today a rejection reaches the request (`ReviewSaver.ts:132-136`); `allSettled` keeps that and lets every channel finish. Update the risk bullet.
2. Code comment: "Each channel catches per send (R87); a rejection is rethrown after all three settle."
3. `ReviewNotifierService.test.ts:1154-1161` asserts log order across channels; with concurrency `UNKNOWN_TRANSPORT_TEXT` comes first. Compare sorted lists there.
4. Line refs: the publish loop is `ReviewSaver.ts:132-136`, `createEvent` at `:144`; O7 part F has landed.

## Owner decision (2026-12-14)

(b): move notifications (websocket, sinks, transports) to a background task per save. Concurrent fan-out in the request is rejected: DynamoDB limits concurrent reads/writes, so unbounded parallel calls are not acceptable.

## Owner decisions (2026-12-15)

1. **Use continuation, not at-most-once.** Before each fact (and between recipient batches inside long facts if needed),
   check `controller.runtime.isCloseToTimeout(...)`; when close, call `controller.response.continue({...})` with the
   position (next fact index, and recipient cursor if mid-fact) so the next Step Functions invocation resumes where it
   left off. `maxIterations` must allow continuation (not 1). Make resumption idempotent at fact (and batch)
   boundaries: never redo a completed fact/batch; record progress in the continue values before sending further.
   The at-most-once / "skip and log past the budget" text above is superseded.
2. Batch sizes stay 10 (read checks), 10 (websocket), 5 (inbox).
3. Trigger after the target sync and before in-request event publishing; out-of-order delivery across quick saves is
   accepted.
4. Skip the task when no fact has a notification handler type (e.g. only `overridden`).

## Review corrections (2026-12-15; apply these; they override the text above)

1. **Continue mechanics.** `controller.response.continue(input, opts)` shallow-merges into the task input and sets
   RUNNING (`TaskResponse.ts:60-73`, `DatabaseResponse.ts:71-87`); on AWS it re-enters `Run` as a fresh Lambda. Keep
   the cursor in **output** via `controller.state.updateOutput({ nextFact })` (saved at once, `TaskController.ts:37`,
   `TaskManagerStore.ts:167-178`; precedent `WorkflowStepRunTaskHandler.ts:129-145`); call `continue(input)` with the
   input unchanged.
2. **Idempotent resume.** Write `{ nextFact: i + 1 }` **before** handling fact i. A recovered/repeated iteration then
   skips fact i (partial delivery lost; never duplicated). Check `isCloseToTimeout(margin)` only before the 2nd and
   later facts of an iteration (progress guaranteed). On AWS a Lambda crash/throttle goes to Fail (no Retry,
   `definition.ts:58-63`) and does not resume.
3. **`maxIterations: 10`, margin ~120 s, fact-level granularity** (a ~200 pool is ~140 sequential round trips =
   seconds; no recipient cursor through `ReviewNotifierService`).
4. **No `selfCleanup` (blocking).** It lists children/logs by `parentId` (`CleanupTaskSubtreeUseCase.ts:51-104`), which
   on plain DynamoDB scans every task of the tenant per save. Keep `databaseLogs: false`; delete the task with
   `DeleteTaskUseCase.execute(task.id)` in `onDone`/`onError`.
5. **Drop the `isAborted()` check** (status cached at run start, `TaskController.ts:78`; `aborted` runs no hook).
6. **The record can stay behind** after a crash/timeout/throttle; remove "it never stays behind".
7. **`isPrivate` does not hide task records:** GraphQL `getTask`/`listTasks` return `input` to anyone with
   `backgroundTasks.task` read (`BackgroundTasksGraphQLSchema.ts:74-100,327-333`); `BackgroundTaskService.ts:121` logs
   the task when the transport returns null. Review title, steps and comments are readable for the task's life.
   Document as a risk (admin-level permission, short window); `notifyPreviousOwner` is now briefly stored.
8. **Skip with `canHandle(fact)`** on `ReviewNotificationHandler` (replaces step 3's early return); the trigger depends
   on `[ReviewNotificationHandler, { multiple: true }]` and triggers only if some handler handles some fact; the task
   calls `canHandle` before `handle`.
9. **OpenSearch verified:** json stored as `rawValue`, `rawValues` mapped `enabled: false`
   (`JsonFieldIndex.ts:9-11`, `api-opensearch/src/indexConfiguration/base.ts:30-33`); DDB-ES record compressed. ~3–4
   streamed index writes per task on DDB-ES.
10. **Mechanics verified:** task triggering a task (`StepRunReachService.ts:43`, not a child without `parent`);
    `createdBy` at create time (`TasksRepository.ts:89-100`); tenant from `TenantContext`
    (`StepFunctionService.ts:44-53`, `InProcessTaskService.ts:27-35`); task Lambda has the graphql role
    (`ApiBackgroundTask.ts:23-28`) so websocket and SES work.
11. **Recipient filtering verified** (per-user `withIdentity` + `withAuthorization`, `CandidateReadAccess.ts:194-206`).
12. **Bulk fan-out risk:** `CancelTargetReviews` starts N tasks → N Lambdas at once (unbounded across Lambdas);
    throttled Lambdas lose notifications silently. Standalone bounded by `MAX_RUNNING_ITERATIONS = 5`.
13. **Tests:** continuation cases (cursor saved and continue at timeout; resume skips done facts; repeated iteration
    does not resend; max-iterations guard errors and deletes); definition test `maxIterations: 10`, no `selfCleanup`;
    note inline mode shares request caches (read counts differ from production); error code
    `Workflows/ReviewNotifications/Timeout` (three parts); step 3 bodies change `event.payload` → params.

## Owner decisions on review findings (2026-12-15)

- **Bulk saves use one task.** `CancelTargetReviews` (and any other multi-review save path) collects all saved
  reviews and their facts and triggers ONE task; task input becomes a list of `{ review, facts }` items processed
  sequentially, with the cursor `{ nextItem, nextFact }` and the same continuation rules. Single saves send a list of
  one. The trigger must not run once per review inside a loop.
- **Task input stays the review snapshot**; the GraphQL `getTask`/`listTasks` exposure (correction 7) is accepted and
  documented as a known risk.

Note (2026-12-15): the automated security review flagged the snapshot-in-task-input exposure again (WIP commit
`31b152fb0d`). The owner accepted it; a possible follow-up is to make background-tasks `GetTask`/`ListTasks` filter
or redact tasks of private definitions, which would close it for every private task, not only workflows.
