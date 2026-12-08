import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WebhookNotAuthorizedError } from "~/admin/domain/errors.js";
import type { WebhookPersistenceError } from "~/admin/domain/errors.js";
import type { WebhookValidationError } from "~/admin/domain/errors.js";
import type { Webhook } from "~/admin/shared/types.js";

export interface CreateWebhookInput {
    name: string;
    endpointUrl: string;
    events: string[];
    slug?: string;
    description?: string;
    enabled?: boolean;
}

// Gateway

export interface ICreateWebhookGateway {
    execute(input: CreateWebhookInput): Promise<Webhook>;
}

export const CreateWebhookGateway =
    createAbstraction<ICreateWebhookGateway>("CreateWebhookGateway");

export namespace CreateWebhookGateway {
    export type Interface = ICreateWebhookGateway;
    export type Params = CreateWebhookInput;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<Webhook>;
}

// Use Case

export interface ICreateWebhookErrors {
    validation: WebhookValidationError;
    notAuthorized: WebhookNotAuthorizedError;
    persistence: WebhookPersistenceError;
    domain: DomainError;
}

type UseCaseError = ICreateWebhookErrors[keyof ICreateWebhookErrors];

export interface ICreateWebhookUseCase {
    execute(input: CreateWebhookInput): Promise<Result<Webhook, UseCaseError>>;
}

export const CreateWebhookUseCase =
    createAbstraction<ICreateWebhookUseCase>("CreateWebhookUseCase");

export namespace CreateWebhookUseCase {
    export type Interface = ICreateWebhookUseCase;
    export type Params = CreateWebhookInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Webhook, UseCaseError>>;
}
