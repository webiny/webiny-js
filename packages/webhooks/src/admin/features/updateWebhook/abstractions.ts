import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WebhookNotAuthorizedError } from "~/admin/domain/errors.js";
import type { WebhookNotFoundError } from "~/admin/domain/errors.js";
import type { WebhookPersistenceError } from "~/admin/domain/errors.js";
import type { WebhookValidationError } from "~/admin/domain/errors.js";
import type { Webhook } from "~/admin/shared/types.js";

export interface UpdateWebhookInput {
    name?: string;
    slug?: string;
    endpointUrl?: string;
    description?: string;
    enabled?: boolean;
    events?: string[];
}

// Gateway

export interface IUpdateWebhookGateway {
    execute(id: string, input: UpdateWebhookInput): Promise<Webhook>;
}

export const UpdateWebhookGateway =
    createAbstraction<IUpdateWebhookGateway>("UpdateWebhookGateway");

export namespace UpdateWebhookGateway {
    export type Interface = IUpdateWebhookGateway;
    export type Params = UpdateWebhookInput;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<Webhook>;
}

// Use Case

export interface IUpdateWebhookErrors {
    notFound: WebhookNotFoundError;
    validation: WebhookValidationError;
    notAuthorized: WebhookNotAuthorizedError;
    persistence: WebhookPersistenceError;
    domain: DomainError;
}

type UseCaseError = IUpdateWebhookErrors[keyof IUpdateWebhookErrors];

export interface IUpdateWebhookUseCase {
    execute(id: string, input: UpdateWebhookInput): Promise<Result<Webhook, UseCaseError>>;
}

export const UpdateWebhookUseCase =
    createAbstraction<IUpdateWebhookUseCase>("UpdateWebhookUseCase");

export namespace UpdateWebhookUseCase {
    export type Interface = IUpdateWebhookUseCase;
    export type Params = UpdateWebhookInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Webhook, UseCaseError>>;
}
