import { BaseError } from "@webiny/feature/admin";

/*
 * Webhook errors, with the same codes and data as the webhooks API's errors
 * (`src/api/domain/errors.ts`). An error the API returns arrives as a `GatewayError` with one of
 * these codes: the classes describe its type, and `error.is(code)` recognizes it. The admin raises
 * an error itself as an instance of its class.
 */

/** One invalid field, as the API's `WebhookValidationError` reports it. */
export interface WebhookValidationIssue {
    field: string;
    code: string;
    message: string;
}

export class WebhookNotFoundError extends BaseError {
    override readonly code = "Webhooks/Webhook/NotFound" as const;

    public constructor(id: string) {
        super({ message: `Webhook "${id}" was not found.` });
    }
}

export class WebhookDeliveryNotFoundError extends BaseError {
    override readonly code = "Webhooks/Delivery/NotFound" as const;

    public constructor(id: string) {
        super({ message: `Webhook delivery "${id}" was not found.` });
    }
}

export class WebhookValidationError extends BaseError<{ issues: WebhookValidationIssue[] }> {
    override readonly code = "Webhooks/Webhook/ValidationError" as const;

    public constructor(message: string, issues: WebhookValidationIssue[] = []) {
        super({ message, data: { issues } });
    }
}

export interface WebhookPersistenceErrorData {
    originalMessage: string;
    originalCode?: string;
    originalData?: unknown;
}

export class WebhookPersistenceError extends BaseError<WebhookPersistenceErrorData> {
    override readonly code = "Webhooks/Webhook/PersistenceError" as const;

    public constructor(message: string) {
        super({ message, data: { originalMessage: message } });
    }
}

export interface WebhookDeliveryNotQueuedErrorData {
    deliveryId: string;
    /** False when the delivery could not be marked failed either, so it is still stored as pending. */
    markedFailed: boolean;
}

export class WebhookDeliveryNotQueuedError extends BaseError<WebhookDeliveryNotQueuedErrorData> {
    override readonly code = "Webhooks/Delivery/NotQueued" as const;

    public constructor(message: string, data: WebhookDeliveryNotQueuedErrorData) {
        super({ message, data });
    }
}

export class WebhookNotAuthorizedError extends BaseError {
    override readonly code = "Webhooks/Webhook/NotAuthorized" as const;

    public constructor() {
        super({ message: "Not authorized!" });
    }
}
