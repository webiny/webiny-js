import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WebhookDeliveryNotQueuedError } from "~/admin/domain/errors.js";
import type { WebhookNotAuthorizedError } from "~/admin/domain/errors.js";
import type { WebhookNotFoundError } from "~/admin/domain/errors.js";
import type { WebhookPersistenceError } from "~/admin/domain/errors.js";
import type { WebhookDelivery } from "~/admin/shared/types.js";

// Gateway

export interface ITriggerWebhookGateway {
    execute(id: string, payload: Record<string, unknown>): Promise<WebhookDelivery>;
}

export const TriggerWebhookGateway =
    createAbstraction<ITriggerWebhookGateway>("TriggerWebhookGateway");

export namespace TriggerWebhookGateway {
    export type Interface = ITriggerWebhookGateway;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<WebhookDelivery>;
}

// Use Case

export interface ITriggerWebhookErrors {
    notFound: WebhookNotFoundError;
    notQueued: WebhookDeliveryNotQueuedError;
    notAuthorized: WebhookNotAuthorizedError;
    persistence: WebhookPersistenceError;
    domain: DomainError;
}

type UseCaseError = ITriggerWebhookErrors[keyof ITriggerWebhookErrors];

export interface ITriggerWebhookUseCase {
    execute(
        id: string,
        payload: Record<string, unknown>
    ): Promise<Result<WebhookDelivery, UseCaseError>>;
}

export const TriggerWebhookUseCase =
    createAbstraction<ITriggerWebhookUseCase>("TriggerWebhookUseCase");

export namespace TriggerWebhookUseCase {
    export type Interface = ITriggerWebhookUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<WebhookDelivery, UseCaseError>>;
}
