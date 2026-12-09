# ADR-008: Admin failure events never throw

## Status

Accepted

## Context

Some admin use cases publish a failure event through `@webiny/app`'s `EventPublisher` when they return a failed `Result`: `PublishPageUseCase` publishes `PagePublishErrorEvent`, and the schedule use cases publish `ScheduleActionErrorEvent`. Extensions handle these to react while core's own UI runs the use case, for example by opening their own validation dialog next to Webiny's toast.

On the backend, a handler's exception propagates out of `EventPublisher.publish()` to the use case, and from there to the caller. `@webiny/app`'s `EventPublisher.publish()` behaves the same way.

On the admin side that is the wrong outcome for a failure event. An admin use case never throws: every failure is a failed `Result`. If a handler's exception escaped, a broken extension would replace the original error (the one the user needs to see) with its own, or crash the caller that only expected a `Result`.

## Decision

A use case that publishes a failure event does it in its own private `publishErrorEvent(event)` method. The method awaits `EventPublisher.publish()`, logs whatever a handler throws with `console.error`, and never rethrows. The use case then returns the same failed `Result` it would have returned with no handler at all.

`EventPublisher.publish()` itself is unchanged. Every other caller still gets a handler's exception, as on the backend. `EventPublisher` stays a required dependency of these use cases.

The failed `Result` stays the main way to get the error. The event only exists so an extension can react while core's UI calls the use case.

### Naming

Failure events don't follow the `{Entity}{Before|After}{Action}Event` pattern. That pattern describes a point in time around an action that runs: before it starts, or after it completes. A failure event marks neither. The action didn't complete, and the event reports the error, not a step of the lifecycle. A name like `PageAfterPublishFailedEvent` reads as "after publish", which a handler author could take for the success hook.

So failure events are named after the error they carry:

- The event class is `{Subject}ErrorEvent` and the handler abstraction is `{Subject}ErrorEventHandler`, for example `PagePublishErrorEvent` / `PagePublishErrorEventHandler`, and `ScheduleActionErrorEvent` / `ScheduleActionErrorEventHandler`.
- The `eventType` ends in `Error` or `error`, for example `"page.publishError"` and `"scheduleAction.error"`. `ScheduleActionErrorEvent` covers both scheduling a publish and scheduling an unpublish, so it has no single action name.

Any new admin failure event uses the same pattern.

## Consequences

**Positive:** A broken extension handler can't hide the original error or make a use case throw. Core's toast and the `Result` are the same with or without handlers.

**Negative:** Admin failure events behave differently from backend events: an exception in a handler doesn't stop anything, and the only trace of it is the console. Handlers that need to report their own failure must do it themselves.
