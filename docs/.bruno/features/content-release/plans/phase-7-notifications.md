# Content Releases Phase 7: Notifications Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tell the right people, in the inbox and by email, when a release or one of its items needs attention.

**Architecture:** `notifications-integrations` listens to the six events of `content-releases`, as it already does for workflows and collaboration. One handler per event builds one message; one notifier sends that message to the inbox and by email. `content-releases` knows nothing about notifications.

**Tech Stack:** `@webiny/notifications`, `@webiny/notifications-integrations`, `SendMailUseCase` from `@webiny/api-mailer`, `ListUsersUseCase` and `PublicUrls` from `@webiny/api-core`.

**Spec:** [spec.md](../spec.md) section 9, section 6 (who is notified on failures), section 3 ("Remove eligibility"), section 12 (times). Decisions D30, D31, D39, D44, D63, D72, D73, D92, D98, D108, D122, D126. Design screens 7a and 7b; where they differ, the spec applies. Master plan: [plan.md](../plan.md). Names: [contracts.md](./contracts.md).

## Global Constraints

- All constraints of [phase 1](./phase-1-foundation.md), and the rules in contracts.md.
- Every event goes out in-app and by email. All emails use one layout with their own text.
- Recipients: the release's Notify list. For "Eligibility removed": the user who marked the item. Nobody else, and nobody is left out because they caused the event.
- The notification opens the release. For "Eligibility removed" it opens the content.
- No notification for a successful run or an undo.
- Emails show UTC, labelled "UTC". The admin shows times in the viewer's browser time zone, so an in-app text contains no time.
- A failed notification never fails the change that caused it. It is logged with code and name only, because mail errors can contain addresses.
- The handlers are registered with and without the license: the "missing license" notification is sent exactly when there is none.

## Provisional texts

The canvas has the titles of five in-app rows (7a), "2 errors", "45 changed", "Nothing ran", "I, by A" and "#6 → #7", and the email of the early check (7b). All other texts in the tables of task 2 are not on it. The owner confirms them together with those of phases 8 and 9, before the user guide is written (phase 10, task 7).

## Review Focus

1. The project has no mailer: the inbox still works, and nothing is logged as an error (task 3).
2. A recipient was deleted, or their email is not an address: the others are still notified (task 4).
3. A release name or item title contains HTML or a line break (task 3).
4. The admin URL is unknown: the email goes out without a button (task 4).
5. A notification is marked as read: its link and time are still there (task 1).

## Not in this phase

Everything the admin renders: icons, colors, texts around the stored ones, opening `link.path`, showing `relevantOn` in local time (phase 9). Until then the inbox lists these notifications without an icon, and a click only marks them as read. Do not release phase 7 without phase 9.

## Contract changes needed

None open: [contracts.md](./contracts.md) contains the changes this phase asked for. Open approvals: the handlers of `ReleaseEarlyCheckFailedEvent`, `ReleaseFinalCheckFailedEvent` and `ReleaseRunFailedEvent`. Without them, three of the six notifications have no source.

## Why the workflows mail transport is not reused

D30 asks to reuse it; D112 decides for the general mail service instead, so that release emails do not depend on the workflows license. `MailNotificationTransport` is registered only with the workflows license (`workflows/src/api/WorkflowsFeature.ts`), and its layout has fixed workflow rows ("Step", "Requested by"; `NotificationMail.ts`). This phase uses the same mailer, `SendMailUseCase`, copies its sending rules, and imports from `@webiny/workflows`, which is already a dependency:

- `NotificationMail.escapeHtml` (`api/features/notifications/NotificationTransport/NotificationMail.js`)
- `NotificationMessages.toSingleLine` (`api/domain/notifications/NotificationMessages.js`)
- `ErrorLogFields.from` (`api/features/notifications/shared/ErrorLogFields.js`)
- `MAIL_BCC_CHUNK_SIZE`, 50 (`api/features/notifications/shared/constants.js`)

The first three are static methods and the last one a constant, so they work without the workflows license, when nothing of that package is registered.

---

### Task 1: Notification types, link path and time

**Files** (in `packages/notifications`):
- Modify `src/api/domain/notification/abstractions.ts`: `NotificationType`, `NotificationLink`, `INotificationValues`
- Modify `src/api/domain/notification/notificationModel.ts`: the predefined values, field `relevantOn` (`datetime().withTimezone()`)
- Modify `src/api/domain/notification/NotificationMapper.ts`
- Modify `src/api/features/CreateNotification/abstractions.ts`, `CreateNotificationUseCase.ts`
- Modify `src/api/features/UpdateNotification/UpdateNotificationRepository.ts`: it lists every field, so a new one is lost on "mark as read" unless it is added
- Modify `src/api/graphql/notifications.ts`: `NotificationTypeValue`, `NotificationLink.path`, `Notification.relevantOn`
- Modify `vitest.config.ts` and `package.json` (devDependencies), create `ci.config.json`: the test setup of `packages/activity-log` without the svg alias, and the four storage presets of contracts.md, "Tests", as in `packages/workflows/ci.config.json`
- Test: `__tests__/api/releaseNotifications.test.ts`

**Interfaces:**
- Produces: the enum values `releaseEarlyCheckFailed`, `releaseFinalCheckFailed`, `releaseRunFailed`, `releaseItemWithdrawn`, `releaseItemReplaced`, `releaseEligibilityRemoved` (value equals name); `relevantOn` on `CreateNotificationUseCase.Input`; `link.path`.

The enum in the GraphQL schema must change in the same commit: a stored type that the schema does not know fails the whole `listNotifications` query. `src/admin/types.ts` and the admin query stay as they are until phase 9.

- [ ] **Step 1: Write the failing tests** (`createCmsTestHandler` with the package's `Extension`)
  - "stores and lists each release type": table over the six → `listNotifications` returns `type`, `link { app contentType contentId path }` and `relevantOn`
  - "path and relevantOn survive mark as read, archive and unarchive"
  - "a notification without them returns null", for a `mention` with today's link fields
- [ ] **Step 2: Run them** with `yarn test packages/notifications/__tests__/api/releaseNotifications.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** **Step 4: Run them** with `yarn test` and `yarn test:os`, then `yarn test packages/notifications/__tests__/admin/notificationsUseCases.test.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(notifications): add the content release notification types`

### Task 2: The texts

**Files** (tasks 2–5 in `packages/notifications-integrations`, `src/api/contentReleases/`):
- Create `messages/ReleaseMessage.ts`, `messages/UtcTime.ts` and one class per event: `EarlyCheckFailedMessage.ts`, `FinalCheckFailedMessage.ts`, `RunFailedMessage.ts`, `ItemWithdrawnMessage.ts`, `ItemReplacedMessage.ts`, `EligibilityRemovedMessage.ts`
- Modify `package.json`: dependencies `@webiny/content-releases`, `@webiny/api-mailer`
- Test: `__tests__/contentReleases/messages.test.ts`

**Interfaces:**
- Produces:

```ts
class ReleaseMessage {                                   // immutable, plain text only
    static create(p: ReleaseMessageData): ReleaseMessage;
    // read-only: every field of ReleaseMessageData
}
interface ReleaseMessageData {
    type: NotificationType;
    tone: "failure" | "info";
    title: string;                                       // in-app title and mail subject
    snippet: string;                                     // in-app detail
    relevantOn: string | null;
    mail: { tag: string; headline: string; next: string; items: string[]; moreItems: number; button: string };
}
class UtcTime { static from(iso: string): UtcTime; toString(): string }   // "3 Dec 2026, 15:00 UTC"
class EarlyCheckFailedMessage { static from(p: { release: ContentRelease; result: CheckResult; items: CheckErrorItem[] }): ReleaseMessage }
class FinalCheckFailedMessage { static from(p: { release: ContentRelease; report: ReleaseFailureReport }): ReleaseMessage }
class RunFailedMessage { static from(p: ReleaseRunFailedEvent["payload"] & { now: Date }): ReleaseMessage }
class ItemWithdrawnMessage { static from(p: ReleaseItemWithdrawnEvent["payload"]): ReleaseMessage }
class ItemReplacedMessage { static from(p: ReleaseItemReplacedEvent["payload"]): ReleaseMessage }
class EligibilityRemovedMessage { static from(p: EligibilityRemovedEvent["payload"]): ReleaseMessage }
interface CheckErrorItem { title: string; message: string }
```

`UtcTime` uses `Intl.DateTimeFormat("en-GB", …)` with `timeZone: "UTC"`, day, short month, year, and hour and minute with two digits.

**Texts.** `R` is the release name, `I` the item title, `A` the actor's name. "1 error" and "1 item" in the singular.

| Event | Title | Snippet |
| --- | --- | --- |
| Early check failed | Early check failed: R | 2 errors. The release is still scheduled. |
| Final check failed | Final check failed: R | 2 errors. Nothing ran. |
| Final check failed, `report.check` null | Final check failed: R | The final check could not be completed. Nothing ran. (`report.error.message`, no count) |
| Run, `failedItems` | R: 3 items failed | 45 changed. (`counts.succeeded`, also "0 changed.") |
| Run, `stepStopped`, partially released | R: "Build frontend" failed | The release stopped. What earlier steps did stays in place. |
| Run, `stepStopped`, Draft | R: "Build frontend" failed | The release stopped before it changed any content and is a draft again. |
| Run, `reverted`, Draft | R was reverted | The content was put back. The release is a draft again. |
| Run, `reverted`, Reverted, all restored (retry) | R was reverted | The content was put back. |
| Run, `reverted`, before the two rows above: no item was put back (`undo.counts.restored` is 0) and `unresolvedUndoCount` is 0 | R was reverted | No content was changed. (Draft: also "The release is a draft again.") |
| Run, `reverted`, `unresolvedUndoCount` 2 | R was reverted | 2 items or steps could not be restored. |
| Run, `license` | R did not run | There is no valid Content Releases license. The release is a draft again. |
| Run, `notStarted` (D126) | R did not run | It could not be started because of a system error. The release is a draft again. |
| Item withdrawn | Withdrawn from R | I, by A |
| Item withdrawn, `automatic` | Withdrawn from R | I was edited by A and is no longer part of the release. |
| Revision replaced | Revision replaced: R | I, #6 → #7 |
| Revision replaced, same or no revision number | Revision replaced: R | I, marked again by A |
| Eligibility removed | Removed from eligible content: I | A removed I from eligible content. |

If a replacement changes the action and the release has "Release Content", the snippet and the headline of the email add "The release will now publish it." or "… unpublish it."; for redirects "turn it on" and "turn it off". In the snippet a full stop comes before it.

| Event | Tag, tone | Headline | What happens next | Items |
| --- | --- | --- | --- | --- |
| Early check failed | Early check failed, failure | R won't run unless 2 items are fixed. ("… unless 2 errors are fixed." when a step is no longer available, because a step is not an item) | The check at 3 Dec 2026, 14:30 UTC found 2 errors. The release is scheduled for 3 Dec 2026, 15:00 UTC. If the errors are still there at that time, nothing runs. If a fix returns the release to Draft, schedule it again. ("1 error … If the error is still there …"; the time is that of the check in `release`) | errors |
| Final check failed | Final check failed, failure | R did not run because its final check failed. | Nothing ran. The release is a draft again. Fix the errors, then schedule it or run it. | errors |
| Final check failed, `report.check` null | Final check failed, failure | R did not run because its final check failed. | The final check could not be completed. (`report.error.message`) Nothing ran. The release is a draft again. Schedule it again or run it. | – |
| `failedItems` | Items failed, failure | 3 items of R failed. | The other changes stay in place. (Left out when `counts.succeeded` is 0) The release can be retried or undone until 3 Dec 2026, 21:00 UTC. (It does not say "You can": a recipient needs no right on releases, and all share one email. Without a deadline: "The release can be retried or undone." When `release.canUndo(now)` is false, for example without "Release Content" and without a step that has an undo: "The release can be retried until …", or without a deadline "The release can be retried." When `release.canRetry(now)` is false, because a retry ended after the deadline, the sentence is left out.) | failed items with their error |
| `stepStopped` | Release stopped, failure | "Build frontend" failed and stopped R. | Partially released: as the snippet, then the retry sentence of the row above. Draft: The release stopped before it changed any content and is a draft again. What earlier steps did stays in place. | the step with its error |
| `reverted` | Release reverted, failure | R failed and was reverted. | The snippet. With unresolved ones, also: Open the release to retry the undo. | failed items, else the step that decided it; then each step whose undo failed |
| `license` | Release did not run, failure | R did not run because there is no valid Content Releases license. | Nothing ran. The release is a draft again. Renew the license, then schedule it again. | – |
| `notStarted` | Release did not run, failure | R did not run because of a system error. | Nothing ran. The release is a draft again. Schedule it again or run it. | – |
| Item withdrawn | Item withdrawn, info | A withdrew I from R. For `automatic` the snippet | The release is a draft now and does not run on its own. Check it, then schedule it or run it. | – |
| Revision replaced | Revision replaced, info | A replaced #6 of I with #7 in R. Same or no revision number: A marked I again in R. | same as above | – |
| Eligibility removed | Removed from eligible content, info | the snippet | It cannot be added to a release. To release it later, mark it as eligible again. | – |

- Button: "Open the release"; for the last row "Open the content".
- An item is `<title>: <message>`. At most 10 are listed; `moreItems` is the exact total minus the listed ones. The total is `counts.errors` plus the unavailable steps for checks, and `counts.failed` for runs.
- An unavailable step is listed first, as `Step "buildFrontend" is no longer available`, and counts as one error in "2 errors".
- "The release is a draft now" is always true for a withdrawal and a replacement: both return a Scheduled release to Draft. The event does not say whether it was scheduled.
- The undo of a reverted run is `run.undo`, or for a retry the `undo` of the release.
- `run` is null for `license` and `notStarted`. These two texts use only the release, and never the error itself.
- For the other reasons, the data come from `run`: the step with `status` `"failed"` and `decision` `"stop"` or `"revert"`, and `content.failedItems`.

- [ ] **Step 1: Write the failing tests**
  - "formats UTC, whatever the server's time zone": `"2026-12-03T15:00:00.000Z"` → `"3 Dec 2026, 15:00 UTC"`, `"2026-12-03T00:05:00.000Z"` → `"3 Dec 2026, 00:05 UTC"`, also with `TZ=America/New_York`
  - One test per row of both tables, comparing every field
  - "names undo only when it is possible": a release without an undo → "The release can be retried until …", for `failedItems` and `stepStopped`; "a retry that ended after the deadline offers neither and names no time", for both, with `relevantOn` null
  - "a revert that put nothing back says that no content was changed": a step before "Release Content" that reverts, and a first item that fails, for a run and a retry; one restored item → "The content was put back."
  - "a final check without a result shows the message and no count": `check` null → no digit and no `undefined` in any field
  - "the early check email names the time of the check and the run time, both in UTC"; "it counts items, and errors when a step is no longer available"; "nobody is greeted by name, and no text says You can": all recipients share one email
  - "no text says that nothing was published or that changes are live": a release can also unpublish, or have no "Release Content"
  - "a run in which every item failed says nothing about other changes in the email"
  - "no snippet and no title contains a time": over all rows
  - `relevantOn`: early check → `runAt`; `failedItems` and `stepStopped` on a partially released release → `undoDeadline`, or null when `canRetry(now)` is false; every other row → null
  - "lists 10 of 12 failed items and 2 more"; "a run that did not start, for both reasons, has no `undefined` in any field and no code or message of the error"; "one error, one item in the singular"; "an unavailable step without item errors is 1 error"
  - "a redirect replacement says turn it off"; "a release without Release Content says nothing about the action"
- [ ] **Step 2: Run them** with `yarn test packages/notifications-integrations/__tests__/contentReleases/messages.test.ts`. Expected: FAIL. **Step 3: Implement.** **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(notifications-integrations): add the content release notification texts`

### Task 3: The email

**Files:**
- Create `mail/ReleaseMailRenderer.ts`, `mail/ReleaseMailSender.ts`
- Test: `__tests__/contentReleases/mail.test.ts`

**Interfaces:**
- Consumes: `SendMailUseCase` from `@webiny/api-mailer/features/SendMail/index.js`, `NoTransportAvailableError` from `@webiny/api-mailer/domain/MailerService/errors.js`.
- Produces:

```ts
class ReleaseMailRenderer { static render(p: { message: ReleaseMessage; url: string | null }): { subject: string; text: string; html: string } }
class ReleaseMailSender {
    constructor(sendMail: SendMailUseCase.Interface, logger: Logger.Interface);
    send(p: { emails: string[]; message: ReleaseMessage; url: string | null }): Promise<void>;   // never throws
}
```

Layout (7b), for all events: tag, headline, what happens next, items with "and 2 more", button. Inline CSS in the neutral style of `NotificationMail.ts`, whose style constants are private and therefore copied; the tag is red for `failure` and grey for `info`. The text part has the same parts as lines.

Sending rules, as `MailNotificationTransport.ts`: only plain addresses (same pattern), each once, `bcc` in chunks of 50, no transport is not an error, other failures are logged without the error's message.

- [ ] **Step 1: Write the failing tests**
  - "contains tag, headline, next step, items and button, in this order", in `text` and `html`
  - "without a URL there is no button"; "without items there is no list"
  - "escapes every value": release `<b>Spring</b> & "co"` and an item title with `<script>` → no unescaped markup in `html`, readable in `text`
  - "the subject is one line of at most 200 characters": name with `\r\nBcc: x@y.z` → no line break
  - Sending: "120 addresses go out in 3 mails, only as bcc"; "skips repeated addresses and values that are no address"; "nobody left sends nothing"
  - "without a mailer nothing is logged and no further chunk is tried"; "a failing chunk is logged without its message, and the next one is sent"; "a mailer that throws does not throw here"
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement.** **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(notifications-integrations): add the content release email`

### Task 4: The notifier

**Files:**
- Create `ReleaseNotifier/abstractions.ts`, `ReleaseNotifier.ts`, `ReleaseNotificationLink.ts`
- Test: `__tests__/contentReleases/releaseNotifier.test.ts`

**Interfaces:**
- Consumes: `CreateNotificationUseCase`, `ListUsersUseCase`, `IdentityContext`, `PublicUrls`, `TenantContext`, `ReleaseMailSender`, `ReleaseTargetHandlers` (content path).
- Produces:

```ts
class ReleaseNotificationLink {
    static toRelease(releaseId: string): ReleaseNotificationLink;                          // "/content-releases/<id>"
    static toContent(ref: ReleaseTargetRef, path: string): ReleaseNotificationLink;
    toDto(): NotificationLink;
    toUrl(adminUrl: PublicUrl, tenantId: string): string | null;                           // null when the admin URL is unknown
}
interface IReleaseNotifier {
    notify(p: { recipientIds: string[]; actor: PublishingUser | null; message: ReleaseMessage; link: ReleaseNotificationLink }): Promise<void>; // never throws
}
```

Decisions:
- Recipients are loaded with `ListUsersUseCase`, `where: { id_in }`, in `withoutAuthorization`, in one call: a release has at most `MAX_RECIPIENTS` (100) recipients. An id without a user, for example a deleted user or an API key, gets nothing on either channel.
- If the users cannot be loaded, the inbox is still written for all ids, and no email is sent.
- Inbox: one write per user, at most 5 at a time with `ConcurrencySlots`, as `WorkflowReviewRequestedNotificationSink.ts`. The inbox has no create-multiple. One failure does not stop the others.
- Inbox first, then email: a slow mail server must not keep the inbox waiting.
- `actor` is required on a notification. For the three failure events it is `SystemIdentityValue.create()` (`api-core/src/domain/identity/SystemIdentityValue.ts`).
- The release path copies the admin route `/content-releases/:id` of plan.md. The API cannot import the admin route, as `CmsEntryReviewTargetLink.ts` explains.
- The URL is `<admin URL><path>` with `tenantId` as a query parameter, joined as `ReviewTargetLinkService.ts` does: `&` when the path has a `?`. The admin opens the tenant from it.

- [ ] **Step 1: Write the failing tests** (`RecordingCreateNotification`, `RecordingLogger` exist in `__tests__/__helpers/`)
  - "each recipient gets one inbox row and all share one email"; "a repeated id counts once"; "an empty list does nothing"
  - "a deleted user is left out, the others are notified"; "a user without a real address gets only the inbox row"
  - "100 recipients are loaded with one call"
  - "a failing inbox write does not stop the others or the email"; "a failing email does not affect the inbox"; "a failing user lookup still fills the inbox"; no log contains the secret of `__helpers/secret.ts`
  - Links: `"/content-releases/rel1"` → `https://admin.example.com/content-releases/rel1?tenantId=root`; `"/cms/content-entries/article?id=abc%230002"` → `…?id=abc%230002&tenantId=root`; "an unknown admin URL gives an email without a link and an inbox row with its path"
  - "the actor is stored; without one it is System"
  - "works for a user without any right on users"
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement.** **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(notifications-integrations): send release notifications to the inbox and by email`

### Task 5: The six handlers

**Files:**
- Create `ReleaseEarlyCheckFailedNotificationHandler.ts`, `ReleaseFinalCheckFailedNotificationHandler.ts`, `ReleaseRunFailedNotificationHandler.ts`, `ReleaseItemWithdrawnNotificationHandler.ts`, `ReleaseItemReplacedNotificationHandler.ts`, `EligibilityRemovedNotificationHandler.ts`, `feature.ts`
- Modify `src/api/Extension.ts`
- Modify `vitest.config.ts` and `package.json` (devDependencies), create `ci.config.json`, as in task 1
- Test: `__tests__/contentReleases/handlers.test.ts`, `__tests__/contentReleases/integration.test.ts`

**Interfaces:** Consumes: the event handler abstractions of `content-releases` (three from phase 2, two from phase 4, one from phase 5; `ReleaseReturnedToDraft` sends nothing), `ListReleaseItemsUseCase` (phase 3).

Each handler builds the message and calls the notifier. It catches everything, because `EventPublisher` calls the handlers one after another and passes on what they throw.

- Five events: `release.recipientIds`, link to the release. Eligibility removed: `link.publishingUser.id`, link from `getContentPath(link.ref)`.
- The final check event carries its items in `report.items`; nothing is read for it. The early check event carries counts only: its handler reads up to 10 items with `ListReleaseItemsUseCase`, `where: { checkSeverity: "error" }`, in `withoutAuthorization`. OpenSearch can miss results saved a moment ago. That email then lists fewer items, but its counts are exact. If the read fails, it goes out without items.

- [ ] **Step 1: Write the failing tests**
  - Handlers, with a recording notifier: one test per event → recipients, type, link and actor as above; "the user who withdrew the item is notified too when they are on the list"; "an empty Notify list does nothing"
  - "a final check event reads no item list", with items and with `check` null → one notification each
  - "a failing notifier, item list or content path does not throw"
  - "a successful run, an undo and `ReleaseReturnedToDraft` send nothing"
  - Integration, with the extensions of `notifications`, `content-releases` and this package, a fake target handler and a recording mail transport
    - "withdrawing an item notifies the Notify list": two recipients → two inbox rows, one email with both in `bcc`, link to the release
    - "replacing and removing eligibility": the second reaches only the marking user, with the content path
    - "a failing early check and a failing final check": item titles and errors in the email, `relevantOn` is the run time for the first
    - "a run with failed items, a stopped step, an automatic revert": one notification each
    - "without the license at the run time": the notification is sent although the feature is off
    - "a scheduled run that could not be started": one notification to the Notify list, link to the release, from `ReleaseRunFailedEvent` with `run` null and the reason `notStarted`
    - "without a mailer the change still succeeds"
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run them** with `yarn test` and `yarn test:os`; then the existing tests `__tests__/workflows/reviewDecisionNotifications.test.ts`, `reviewRequestedNotifications.test.ts` and `ReviewNotificationLink.test.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(notifications-integrations): notify about content releases`

## Done when

- [ ] Each of the six events reaches the right people in the inbox and by email, with the right link, on all storage presets and without skipped tests.
- [ ] The notifications of workflows and collaboration are unchanged.
- [ ] `yarn check -p` passes for `notifications` and `notifications-integrations`, and `yarn adio` for the new dependencies.

## Not verified

- How mail clients show the layout. Send the six mails once to a real mailbox before the release.
