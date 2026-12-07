# ADR-008: Admin failure events never throw

## Status

Accepted

## Context

Some admin use cases publish a failure event through `@webiny/app`'s `EventPublisher` when they return a failed `Result`: `PublishPageUseCase` publishes `PageAfterPublishFailedEvent`, and the schedule use cases publish `ScheduledActionAfterScheduleFailedEvent`. Extensions handle these to react while core's own UI runs the use case, for example by opening their own validation dialog next to Webiny's toast.

On the backend, a handler's exception propagates out of `EventPublisher.publish()` to the use case, and from there to the caller. `@webiny/app`'s `EventPublisher.publish()` behaves the same way.

On the admin side that is the wrong outcome for a failure event. An admin use case never throws: every failure is a failed `Result`. If a handler's exception escaped, a broken extension would replace the original error (the one the user needs to see) with its own, or crash the caller that only expected a `Result`.

## Decision

Admin use cases publish failure events with `publishEventSafely(eventPublisher, event)` (`@webiny/app/features/eventPublisher`). It awaits `publish()`, logs whatever a handler throws with `console.error`, and never rethrows. The use case then returns the same failed `Result` it would have returned with no handler at all.

`EventPublisher.publish()` itself is unchanged. Every other caller still gets a handler's exception, as on the backend.

The failed `Result` stays the main way to get the error. The event only exists so an extension can react while core's UI calls the use case.

## Consequences

**Positive:** A broken extension handler can't hide the original error or make a use case throw. Core's toast and the `Result` are the same with or without handlers.

**Negative:** Admin failure events behave differently from backend events: an exception in a handler doesn't stop anything, and the only trace of it is the console. Handlers that need to report their own failure must do it themselves.
