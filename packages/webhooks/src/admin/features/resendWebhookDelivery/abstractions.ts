import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WebhookDeliveryNotFoundError } from "~/admin/domain/errors.js";
import type { WebhookDeliveryNotQueuedError } from "~/admin/domain/errors.js";
import type { WebhookNotAuthorizedError } from "~/admin/domain/errors.js";
import type { WebhookPersistenceError } from "~/admin/domain/errors.js";

// Gateway

export interface IResendWebhookDeliveryGateway {
    execute(id: string): Promise<void>;
}

export const ResendWebhookDeliveryGateway = createAbstraction<IResendWebhookDeliveryGateway>(
    "ResendWebhookDeliveryGateway"
);

export namespace ResendWebhookDeliveryGateway {
    export type Interface = IResendWebhookDeliveryGateway;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<void>;
}

// Use Case

export interface IResendWebhookDeliveryErrors {
    notFound: WebhookDeliveryNotFoundError;
    notQueued: WebhookDeliveryNotQueuedError;
    notAuthorized: WebhookNotAuthorizedError;
    persistence: WebhookPersistenceError;
    domain: DomainError;
}

type UseCaseError = IResendWebhookDeliveryErrors[keyof IResendWebhookDeliveryErrors];

export interface IResendWebhookDeliveryUseCase {
    execute(id: string): Promise<Result<void, UseCaseError>>;
}

export const ResendWebhookDeliveryUseCase = createAbstraction<IResendWebhookDeliveryUseCase>(
    "ResendWebhookDeliveryUseCase"
);

export namespace ResendWebhookDeliveryUseCase {
    export type Interface = IResendWebhookDeliveryUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}
