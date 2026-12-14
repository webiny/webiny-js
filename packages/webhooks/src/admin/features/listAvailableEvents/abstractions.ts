import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WebhookNotAuthorizedError } from "~/admin/domain/errors.js";
import type { WebhookEvent } from "~/admin/shared/types.js";

// Gateway

export interface IListAvailableEventsGateway {
    execute(): Promise<WebhookEvent[]>;
}

export const ListAvailableEventsGateway = createAbstraction<IListAvailableEventsGateway>(
    "ListAvailableEventsGateway"
);

export namespace ListAvailableEventsGateway {
    export type Interface = IListAvailableEventsGateway;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<WebhookEvent[]>;
}

// Use Case

export interface IListAvailableEventsErrors {
    notAuthorized: WebhookNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListAvailableEventsErrors[keyof IListAvailableEventsErrors];

export interface IListAvailableEventsUseCase {
    execute(): Promise<Result<WebhookEvent[], UseCaseError>>;
}

export const ListAvailableEventsUseCase = createAbstraction<IListAvailableEventsUseCase>(
    "ListAvailableEventsUseCase"
);

export namespace ListAvailableEventsUseCase {
    export type Interface = IListAvailableEventsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<WebhookEvent[], UseCaseError>>;
}
