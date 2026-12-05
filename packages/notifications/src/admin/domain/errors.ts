import { BaseError } from "@webiny/feature/admin";

/*
 * Notification errors, with the same codes and data as the API's (`src/api/domain`). An error the
 * API returns arrives as a `GatewayError` with one of these codes: the classes describe its type,
 * and `error.is(code)` recognizes it. The admin raises an error itself as an instance of its class.
 */

export class NotificationNotFoundError extends BaseError<{ id: string }> {
    override readonly code = "Notifications/Notification/NotFound" as const;

    public constructor(data: { id: string }) {
        super({
            message: `Notification with id "${data.id}" was not found!`,
            data
        });
    }
}

export class NotificationNotAuthorizedError extends BaseError {
    override readonly code = "Notifications/Notification/NotAuthorized" as const;

    public constructor(message?: string) {
        super({
            message: message || "Not authorized to access this notification."
        });
    }
}
