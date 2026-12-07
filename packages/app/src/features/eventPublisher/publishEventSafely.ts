import type { BaseEvent, IEventPublisher } from "./abstractions.js";

/**
 * Publishes an event and never throws: an error a handler throws is logged with `console.error`
 * and swallowed.
 *
 * For admin use cases that publish a failure event (`PageAfterPublishFailedEvent`,
 * `ScheduledActionAfterScheduleFailedEvent`) next to the failed `Result` they return. A use case never throws, and
 * a broken extension handler must not hide or replace the original error, so whatever a handler
 * throws stays out of the use case's `Result`.
 *
 * This is a deliberate deviation from the backend, where a handler's exception propagates to the
 * caller of `EventPublisher.publish()`. `EventPublisher.publish()` itself is unchanged here too: it
 * still rethrows, and every other caller keeps that behaviour. See
 * `docs/architecture/decisions/008-admin-failure-events-never-throw.md`.
 */
export async function publishEventSafely<TEvent extends BaseEvent<any>>(
    eventPublisher: IEventPublisher,
    event: TEvent
): Promise<void> {
    try {
        await eventPublisher.publish(event);
    } catch (error) {
        console.error(
            `[EventPublisher] A handler of "${event.eventType}" threw. The error is ignored.`,
            error
        );
    }
}
