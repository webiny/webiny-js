import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { ApiKeyNotAuthorizedError } from "~/domain/apiKey/errors.js";
import type { ApiKeyNotFoundError } from "~/domain/apiKey/errors.js";
import type { ApiKey } from "../../types.js";

// Use Case

export interface IGetApiKeyErrors {
    notFound: ApiKeyNotFoundError;
    notAuthorized: ApiKeyNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IGetApiKeyErrors[keyof IGetApiKeyErrors];

export interface IGetApiKeyUseCase {
    execute(id: string): Promise<Result<ApiKey, UseCaseError>>;
}

export const GetApiKeyUseCase = createAbstraction<IGetApiKeyUseCase>(
    "AccessManagement/GetApiKeyUseCase"
);

export namespace GetApiKeyUseCase {
    export type Interface = IGetApiKeyUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ApiKey, UseCaseError>>;
}

// Repository

export interface IGetApiKeyRepositoryErrors {
    notFound: ApiKeyNotFoundError;
    notAuthorized: ApiKeyNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IGetApiKeyRepositoryErrors[keyof IGetApiKeyRepositoryErrors];

export interface IGetApiKeyRepository {
    execute(id: string): Promise<Result<ApiKey, RepositoryError>>;
}

export const GetApiKeyRepository = createAbstraction<IGetApiKeyRepository>(
    "AccessManagement/GetApiKeyRepository"
);

export namespace GetApiKeyRepository {
    export type Interface = IGetApiKeyRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<ApiKey, RepositoryError>>;
}

// Gateway

export interface IGetApiKeyGateway {
    /** Resolves to `null` when the API returns no apiKey and no error. */
    execute(id: string): Promise<ApiKey | null>;
}

export const GetApiKeyGateway = createAbstraction<IGetApiKeyGateway>(
    "AccessManagement/GetApiKeyGateway"
);

export namespace GetApiKeyGateway {
    export type Interface = IGetApiKeyGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<ApiKey | null>;
}
