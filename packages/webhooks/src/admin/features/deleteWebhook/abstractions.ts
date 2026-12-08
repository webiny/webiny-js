import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WebhookNotAuthorizedError } from "~/admin/domain/errors.js";
import type { WebhookNotFoundError } from "~/admin/domain/errors.js";
import type { WebhookPersistenceError } from "~/admin/domain/errors.js";

// Gateway

export interface IDeleteWebhookGateway {
    execute(id: string): Promise<void>;
}

export const DeleteWebhookGateway =
    createAbstraction<IDeleteWebhookGateway>("DeleteWebhookGateway");

export namespace DeleteWebhookGateway {
    export type Interface = IDeleteWebhookGateway;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<void>;
}

// Use Case

export interface IDeleteWebhookErrors {
    notFound: WebhookNotFoundError;
    notAuthorized: WebhookNotAuthorizedError;
    persistence: WebhookPersistenceError;
    domain: DomainError;
}

type UseCaseError = IDeleteWebhookErrors[keyof IDeleteWebhookErrors];

export interface IDeleteWebhookUseCase {
    execute(id: string): Promise<Result<void, UseCaseError>>;
}

export const DeleteWebhookUseCase =
    createAbstraction<IDeleteWebhookUseCase>("DeleteWebhookUseCase");

export namespace DeleteWebhookUseCase {
    export type Interface = IDeleteWebhookUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}
