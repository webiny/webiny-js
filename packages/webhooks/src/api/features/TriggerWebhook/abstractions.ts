import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { WebhookDelivery } from "~/api/domain/WebhookDelivery.js";
import type { WebhookNotFoundError } from "~/api/domain/errors.js";
import type { WebhookPersistenceError } from "~/api/domain/errors.js";
import type { WebhookModelNotFoundError } from "~/api/domain/errors.js";
import type { WebhookNotAuthorizedError } from "~/api/domain/errors.js";
import type { WebhookValidationError } from "~/api/domain/errors.js";
import type { WebhookDeliveryNotQueuedError } from "~/api/domain/errors.js";

type IError =
    | WebhookNotFoundError
    | WebhookPersistenceError
    | WebhookModelNotFoundError
    | WebhookNotAuthorizedError
    | WebhookValidationError
    | WebhookDeliveryNotQueuedError;

export interface ITriggerWebhookUseCase {
    execute(
        webhookId: string,
        payload: Record<string, unknown>
    ): Promise<Result<WebhookDelivery, IError>>;
}

export const TriggerWebhookUseCase = createAbstraction<ITriggerWebhookUseCase>(
    "Webhooks/TriggerWebhookUseCase"
);

export namespace TriggerWebhookUseCase {
    export type Interface = ITriggerWebhookUseCase;
    export type Error = IError;
}
