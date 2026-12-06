import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { GlobalComponentRecord } from "@webiny/website-builder-sdk";
import type { GlobalComponentValidationError } from "~/domain/GlobalComponent/errors.js";

// Params
export interface SaveGlobalComponentParams {
    // One global component in one language; it replaces that component's record in that language and no other.
    globalComponent: GlobalComponentRecord;
}

// UseCase

/**
 * The errors saving a global component can fail with. An error the API returns arrives as a
 * `DomainError` with its code: `result.error.is(code)` recognizes it. An extension adds its own error
 * class here with a module augmentation.
 */
export interface ISaveGlobalComponentErrors {
    validation: GlobalComponentValidationError;
    domain: DomainError;
}

type UseCaseError = ISaveGlobalComponentErrors[keyof ISaveGlobalComponentErrors];

export interface ISaveGlobalComponentUseCase {
    execute(
        params: SaveGlobalComponentParams
    ): Promise<Result<GlobalComponentRecord, UseCaseError>>;
}

export const SaveGlobalComponentUseCase = createAbstraction<ISaveGlobalComponentUseCase>(
    "WebsiteBuilder/SaveGlobalComponentUseCase"
);
export namespace SaveGlobalComponentUseCase {
    export type Interface = ISaveGlobalComponentUseCase;
    export type Params = SaveGlobalComponentParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<GlobalComponentRecord, UseCaseError>>;
}

// Repository
export interface ISaveGlobalComponentRepositoryErrors {
    domain: DomainError;
}

type RepositoryError =
    ISaveGlobalComponentRepositoryErrors[keyof ISaveGlobalComponentRepositoryErrors];

export interface ISaveGlobalComponentRepository {
    execute(
        globalComponent: GlobalComponentRecord
    ): Promise<Result<GlobalComponentRecord, RepositoryError>>;
}

export const SaveGlobalComponentRepository = createAbstraction<ISaveGlobalComponentRepository>(
    "WebsiteBuilder/SaveGlobalComponentRepository"
);
export namespace SaveGlobalComponentRepository {
    export type Interface = ISaveGlobalComponentRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<GlobalComponentRecord, RepositoryError>>;
}

// Gateway

/**
 * Throws `GatewayError` on any failure.
 */
export interface ISaveGlobalComponentGateway {
    execute(globalComponent: GlobalComponentRecord): Promise<GlobalComponentRecord>;
}

export const SaveGlobalComponentGateway = createAbstraction<ISaveGlobalComponentGateway>(
    "WebsiteBuilder/SaveGlobalComponentGateway"
);
export namespace SaveGlobalComponentGateway {
    export type Interface = ISaveGlobalComponentGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
}
