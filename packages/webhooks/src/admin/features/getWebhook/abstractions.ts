import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WebhookNotAuthorizedError } from "~/admin/domain/errors.js";
import type { WebhookNotFoundError } from "~/admin/domain/errors.js";
import type { Webhook } from "~/admin/shared/types.js";

// Gateway

export interface IGetWebhookGateway {
    execute(id: string): Promise<Webhook | null>;
}

export const GetWebhookGateway = createAbstraction<IGetWebhookGateway>("GetWebhookGateway");

export namespace GetWebhookGateway {
    export type Interface = IGetWebhookGateway;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<Webhook | null>;
}

// Use Case

export interface IGetWebhookErrors {
    notFound: WebhookNotFoundError;
    notAuthorized: WebhookNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IGetWebhookErrors[keyof IGetWebhookErrors];

export interface IGetWebhookUseCase {
    execute(id: string): Promise<Result<Webhook, UseCaseError>>;
}

export const GetWebhookUseCase = createAbstraction<IGetWebhookUseCase>("GetWebhookUseCase");

export namespace GetWebhookUseCase {
    export type Interface = IGetWebhookUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Webhook, UseCaseError>>;
}
