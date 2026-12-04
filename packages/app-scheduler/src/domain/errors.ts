import { BaseError } from "@webiny/feature/admin";

/*
 * Scheduler errors, with the same codes as api-scheduler's errors. An error the API returns
 * arrives as a `GatewayError` with one of these codes: the classes describe its type, and
 * `error.is(code)` recognizes it. The admin raises an error itself as an instance of its class.
 */

export class ScheduledActionNotFoundError extends BaseError<{ scheduleId: string }> {
    override readonly code = "Scheduler/ScheduledAction/NotFound" as const;

    public constructor(scheduleId: string) {
        super({
            message: `Scheduled action "${scheduleId}" was not found.`,
            data: {
                scheduleId
            }
        });
    }
}

export class SchedulerNotAuthorizedError extends BaseError {
    override readonly code = "Scheduler/ScheduledAction/NotAuthorized" as const;

    public constructor() {
        super({ message: "Not authorized!" });
    }
}

export class InvalidScheduleDateError extends BaseError<{ scheduleFor: string | null }> {
    override readonly code = "Scheduler/ScheduledAction/InvalidDate" as const;

    public constructor(scheduleFor: string | null) {
        super({
            message: scheduleFor
                ? "Cannot schedule in the past"
                : "A valid schedule date is required",
            data: {
                scheduleFor
            }
        });
    }
}
