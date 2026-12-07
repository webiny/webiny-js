import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { GlobalComponentRecord } from "@webiny/website-builder-sdk";

export interface ListGlobalComponentsParams {
    // A language code, or "default" for documents without a language.
    language: string;
    // Also list the "default" records of globals that have none in `language`.
    fallback?: boolean;
}

// UseCase

/**
 * The errors listing global components can fail with. An error the API returns arrives as a
 * `DomainError` with its code. An extension adds its own error class here with a module augmentation.
 */
export interface IListGlobalComponentsErrors {
    domain: DomainError;
}

type UseCaseError = IListGlobalComponentsErrors[keyof IListGlobalComponentsErrors];

export interface IListGlobalComponentsUseCase {
    execute(
        params: ListGlobalComponentsParams
    ): Promise<Result<GlobalComponentRecord[], UseCaseError>>;
}

export const ListGlobalComponentsUseCase = createAbstraction<IListGlobalComponentsUseCase>(
    "WebsiteBuilder/ListGlobalComponentsUseCase"
);
export namespace ListGlobalComponentsUseCase {
    export type Interface = IListGlobalComponentsUseCase;
    export type Params = ListGlobalComponentsParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<GlobalComponentRecord[], UseCaseError>>;
}

// Gateway

/**
 * Throws `GatewayError` on any failure.
 */
export interface IListGlobalComponentsGateway {
    execute(params: ListGlobalComponentsParams): Promise<GlobalComponentRecord[]>;
}

export const ListGlobalComponentsGateway = createAbstraction<IListGlobalComponentsGateway>(
    "WebsiteBuilder/ListGlobalComponentsGateway"
);
export namespace ListGlobalComponentsGateway {
    export type Interface = IListGlobalComponentsGateway;
    export type Params = ListGlobalComponentsParams;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
}
