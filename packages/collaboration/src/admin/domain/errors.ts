import { BaseError } from "@webiny/feature/admin";

/*
 * Collaboration errors, with the same codes and data as the API's (`src/api/domain`). An error the
 * API returns arrives as a `GatewayError` with one of these codes: the classes describe its type,
 * and `error.is(code)` recognizes it. The admin raises an error itself as an instance of its class.
 */

export class CollabThreadNotFoundError extends BaseError<{ id: string }> {
    override readonly code = "Collaboration/Thread/NotFound" as const;

    public constructor(data: { id: string }) {
        super({
            message: `Collaboration thread with id "${data.id}" was not found!`,
            data
        });
    }
}

export class CollabMessageNotFoundError extends BaseError<{ threadId: string; messageId: string }> {
    override readonly code = "Collaboration/Message/NotFound" as const;

    public constructor(data: { threadId: string; messageId: string }) {
        super({
            message: `Message "${data.messageId}" was not found in thread "${data.threadId}"!`,
            data
        });
    }
}

export class CollabThreadNotAuthorizedError extends BaseError {
    override readonly code = "Collaboration/Thread/NotAuthorized" as const;

    public constructor(message?: string) {
        super({
            message: message || "Not authorized to access this collaboration thread."
        });
    }
}

export class CollabThreadValidationError extends BaseError {
    override readonly code = "Collaboration/Thread/Validation" as const;

    public constructor(message: string) {
        super({ message });
    }
}

export class CollabAnchorNotFoundError extends BaseError<{ contentType: string; locator: string }> {
    override readonly code = "Collaboration/Anchor/NotFound" as const;

    public constructor(data: { contentType: string; locator: string }) {
        super({
            message: `Could not resolve anchor "${data.locator}" for content type "${data.contentType}".`,
            data
        });
    }
}

export class CollabResolverNotFoundError extends BaseError<{ contentType: string }> {
    override readonly code = "Collaboration/Resolver/NotFound" as const;

    public constructor(contentType: string) {
        super({
            message: `No collaboration locator resolver is registered for content type "${contentType}".`,
            data: { contentType }
        });
    }
}
