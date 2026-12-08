import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { WebhookDeliveryNotFoundError } from "~/api/domain/errors.js";
import type { WebhookNotFoundError } from "~/api/domain/errors.js";
import type { WebhookPersistenceError } from "~/api/domain/errors.js";
import type { WebhookModelNotFoundError } from "~/api/domain/errors.js";
import type { WebhookNotAuthorizedError } from "~/api/domain/errors.js";
import type { WebhookValidationError } from "~/api/domain/errors.js";
import type { WebhookDeliveryNotQueuedError } from "~/api/domain/errors.js";

type IError =
    | WebhookDeliveryNotFoundError
    | WebhookNotFoundError
    | WebhookPersistenceError
    | WebhookModelNotFoundError
    | WebhookNotAuthorizedError
    | WebhookValidationError
    | WebhookDeliveryNotQueuedError;

export interface IResendWebhookDeliveryUseCase {
    execute(deliveryId: string): Promise<Result<boolean, IError>>;
}

export const ResendWebhookDeliveryUseCase = createAbstraction<IResendWebhookDeliveryUseCase>(
    "Webhooks/ResendWebhookDeliveryUseCase"
);

export namespace ResendWebhookDeliveryUseCase {
    export type Interface = IResendWebhookDeliveryUseCase;
    export type Error = IError;
}
