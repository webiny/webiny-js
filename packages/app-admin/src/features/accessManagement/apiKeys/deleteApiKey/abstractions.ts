import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { ApiKeyNotAuthorizedError } from "~/domain/apiKey/errors.js";
import type { ApiKeyNotFoundError } from "~/domain/apiKey/errors.js";
import type { ApiKeyPersistenceError } from "~/domain/apiKey/errors.js";

// Use Case

export interface IDeleteApiKeyErrors {
    notFound: ApiKeyNotFoundError;
    notAuthorized: ApiKeyNotAuthorizedError;
    persistence: ApiKeyPersistenceError;
    domain: DomainError;
}

type UseCaseError = IDeleteApiKeyErrors[keyof IDeleteApiKeyErrors];

export interface IDeleteApiKeyUseCase {
    execute(id: string): Promise<Result<void, UseCaseError>>;
}

export const DeleteApiKeyUseCase = createAbstraction<IDeleteApiKeyUseCase>(
    "AccessManagement/DeleteApiKeyUseCase"
);

export namespace DeleteApiKeyUseCase {
    export type Interface = IDeleteApiKeyUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}

// Repository

export interface IDeleteApiKeyRepositoryErrors {
    notFound: ApiKeyNotFoundError;
    notAuthorized: ApiKeyNotAuthorizedError;
    persistence: ApiKeyPersistenceError;
    domain: DomainError;
}

type RepositoryError = IDeleteApiKeyRepositoryErrors[keyof IDeleteApiKeyRepositoryErrors];

export interface IDeleteApiKeyRepository {
    execute(id: string): Promise<Result<void, RepositoryError>>;
}

export const DeleteApiKeyRepository = createAbstraction<IDeleteApiKeyRepository>(
    "AccessManagement/DeleteApiKeyRepository"
);

export namespace DeleteApiKeyRepository {
    export type Interface = IDeleteApiKeyRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}

// Gateway

export interface IDeleteApiKeyGateway {
    execute(id: string): Promise<void>;
}

export const DeleteApiKeyGateway = createAbstraction<IDeleteApiKeyGateway>(
    "AccessManagement/DeleteApiKeyGateway"
);

export namespace DeleteApiKeyGateway {
    export type Interface = IDeleteApiKeyGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<void>;
}
