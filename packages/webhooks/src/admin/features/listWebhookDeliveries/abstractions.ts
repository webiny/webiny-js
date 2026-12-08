import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WebhookNotAuthorizedError } from "~/admin/domain/errors.js";
import type { WebhookPersistenceError } from "~/admin/domain/errors.js";
import type { WebhookDelivery } from "~/admin/shared/types.js";

export interface ListWebhookDeliveriesWhere {
    webhookId_eq?: string;
    eventType_in?: string[];
    status_in?: string[];
}

export interface ListWebhookDeliveriesParams {
    where?: ListWebhookDeliveriesWhere;
    limit?: number;
    after?: string;
}

export interface ListWebhookDeliveriesResult {
    data: WebhookDelivery[];
    meta: {
        cursor: string | null;
        hasMoreItems: boolean;
        totalCount: number;
    };
}

// Gateway

export interface IListWebhookDeliveriesGateway {
    execute(params: ListWebhookDeliveriesParams): Promise<ListWebhookDeliveriesResult>;
}

export const ListWebhookDeliveriesGateway = createAbstraction<IListWebhookDeliveriesGateway>(
    "ListWebhookDeliveriesGateway"
);

export namespace ListWebhookDeliveriesGateway {
    export type Interface = IListWebhookDeliveriesGateway;
    export type Params = ListWebhookDeliveriesParams;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<ListWebhookDeliveriesResult>;
}

// Use Case

export interface IListWebhookDeliveriesErrors {
    notAuthorized: WebhookNotAuthorizedError;
    persistence: WebhookPersistenceError;
    domain: DomainError;
}

type UseCaseError = IListWebhookDeliveriesErrors[keyof IListWebhookDeliveriesErrors];

export interface IListWebhookDeliveriesUseCase {
    execute(
        params: ListWebhookDeliveriesParams
    ): Promise<Result<ListWebhookDeliveriesResult, UseCaseError>>;
}

export const ListWebhookDeliveriesUseCase = createAbstraction<IListWebhookDeliveriesUseCase>(
    "ListWebhookDeliveriesUseCase"
);

export namespace ListWebhookDeliveriesUseCase {
    export type Interface = IListWebhookDeliveriesUseCase;
    export type Params = ListWebhookDeliveriesParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ListWebhookDeliveriesResult, UseCaseError>>;
}
