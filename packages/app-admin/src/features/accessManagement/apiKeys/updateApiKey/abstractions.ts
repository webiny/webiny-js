import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { Identity } from "~/domain/Identity.js";
import type { ApiKeyNotAuthorizedError } from "~/domain/apiKey/errors.js";
import type { ApiKeyNotFoundError } from "~/domain/apiKey/errors.js";
import type { ApiKeyPersistenceError } from "~/domain/apiKey/errors.js";
import type { ApiKeyValidationError } from "~/domain/apiKey/errors.js";
import type { ApiKey } from "../../types.js";

export interface IUpdateApiKeyData {
    name: string;
    description: string;
    permissions: Identity.Permission[];
}

// Use Case

export interface IUpdateApiKeyErrors {
    notFound: ApiKeyNotFoundError;
    validation: ApiKeyValidationError;
    notAuthorized: ApiKeyNotAuthorizedError;
    persistence: ApiKeyPersistenceError;
    domain: DomainError;
}

type UseCaseError = IUpdateApiKeyErrors[keyof IUpdateApiKeyErrors];

export interface IUpdateApiKeyUseCase {
    execute(id: string, data: IUpdateApiKeyData): Promise<Result<ApiKey, UseCaseError>>;
}

export const UpdateApiKeyUseCase = createAbstraction<IUpdateApiKeyUseCase>(
    "AccessManagement/UpdateApiKeyUseCase"
);

export namespace UpdateApiKeyUseCase {
    export type Interface = IUpdateApiKeyUseCase;
    export type Params = IUpdateApiKeyData;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ApiKey, UseCaseError>>;
}

// Repository

export interface IUpdateApiKeyRepositoryErrors {
    notFound: ApiKeyNotFoundError;
    validation: ApiKeyValidationError;
    notAuthorized: ApiKeyNotAuthorizedError;
    persistence: ApiKeyPersistenceError;
    domain: DomainError;
}

type RepositoryError = IUpdateApiKeyRepositoryErrors[keyof IUpdateApiKeyRepositoryErrors];

export interface IUpdateApiKeyRepository {
    execute(id: string, data: IUpdateApiKeyData): Promise<Result<ApiKey, RepositoryError>>;
}

export const UpdateApiKeyRepository = createAbstraction<IUpdateApiKeyRepository>(
    "AccessManagement/UpdateApiKeyRepository"
);

export namespace UpdateApiKeyRepository {
    export type Interface = IUpdateApiKeyRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<ApiKey, RepositoryError>>;
}

// Gateway

export interface IUpdateApiKeyGateway {
    execute(id: string, data: IUpdateApiKeyData): Promise<ApiKey>;
}

export const UpdateApiKeyGateway = createAbstraction<IUpdateApiKeyGateway>(
    "AccessManagement/UpdateApiKeyGateway"
);

export namespace UpdateApiKeyGateway {
    export type Interface = IUpdateApiKeyGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<ApiKey>;
}
