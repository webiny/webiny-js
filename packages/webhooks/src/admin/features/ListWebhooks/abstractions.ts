import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WebhookNotAuthorizedError } from "~/admin/domain/errors.js";
import type { WebhookPersistenceError } from "~/admin/domain/errors.js";
import type { Webhook } from "~/admin/shared/types.js";

export interface IListWebhooksInput {
    where?: Record<string, unknown>;
    sort?: string[];
    limit?: number;
    after?: string;
}

export interface IListWebhooksMeta {
    cursor: string | null;
    hasMoreItems: boolean;
    totalCount: number;
}

export interface IListWebhooksOutput {
    items: Webhook[];
    meta: IListWebhooksMeta;
}

// Gateway

export interface IListWebhooksGateway {
    execute(input: IListWebhooksInput): Promise<IListWebhooksOutput>;
}

export const ListWebhooksGateway = createAbstraction<IListWebhooksGateway>("ListWebhooksGateway");

export namespace ListWebhooksGateway {
    export type Interface = IListWebhooksGateway;
    export type Params = IListWebhooksInput;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<IListWebhooksOutput>;
}

// Repository

export interface IListWebhooksRepositoryErrors {
    notAuthorized: WebhookNotAuthorizedError;
    persistence: WebhookPersistenceError;
    domain: DomainError;
}

type RepositoryError = IListWebhooksRepositoryErrors[keyof IListWebhooksRepositoryErrors];

export interface IListWebhooksRepository {
    execute(input: IListWebhooksInput): Promise<Result<IListWebhooksOutput, RepositoryError>>;
}

export const ListWebhooksRepository =
    createAbstraction<IListWebhooksRepository>("ListWebhooksRepository");

export namespace ListWebhooksRepository {
    export type Interface = IListWebhooksRepository;
    export type Params = IListWebhooksInput;
    export type Error = RepositoryError;
    export type Return = Promise<Result<IListWebhooksOutput, RepositoryError>>;
}

// Use Case

export interface IListWebhooksErrors {
    notAuthorized: WebhookNotAuthorizedError;
    persistence: WebhookPersistenceError;
    domain: DomainError;
}

type UseCaseError = IListWebhooksErrors[keyof IListWebhooksErrors];

export interface IListWebhooksUseCase {
    execute(input: IListWebhooksInput): Promise<Result<IListWebhooksOutput, UseCaseError>>;
}

export const ListWebhooksUseCase = createAbstraction<IListWebhooksUseCase>("ListWebhooksUseCase");

export namespace ListWebhooksUseCase {
    export type Interface = IListWebhooksUseCase;
    export type Params = IListWebhooksInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<IListWebhooksOutput, UseCaseError>>;
}
