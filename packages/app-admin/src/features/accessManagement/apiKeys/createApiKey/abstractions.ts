import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { Identity } from "~/domain/Identity.js";
import type { ApiKeyNotAuthorizedError } from "~/domain/apiKey/errors.js";
import type { ApiKeyPersistenceError } from "~/domain/apiKey/errors.js";
import type { ApiKeyValidationError } from "~/domain/apiKey/errors.js";
import type { ApiKey } from "../../types.js";

export interface ICreateApiKeyData {
    name: string;
    slug: string;
    description: string;
    permissions: Identity.Permission[];
}

// Use Case

export interface ICreateApiKeyErrors {
    validation: ApiKeyValidationError;
    notAuthorized: ApiKeyNotAuthorizedError;
    persistence: ApiKeyPersistenceError;
    domain: DomainError;
}

type UseCaseError = ICreateApiKeyErrors[keyof ICreateApiKeyErrors];

export interface ICreateApiKeyUseCase {
    execute(data: ICreateApiKeyData): Promise<Result<ApiKey, UseCaseError>>;
}

export const CreateApiKeyUseCase = createAbstraction<ICreateApiKeyUseCase>(
    "AccessManagement/CreateApiKeyUseCase"
);

export namespace CreateApiKeyUseCase {
    export type Interface = ICreateApiKeyUseCase;
    export type Params = ICreateApiKeyData;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ApiKey, UseCaseError>>;
}

// Repository

export interface ICreateApiKeyRepositoryErrors {
    validation: ApiKeyValidationError;
    notAuthorized: ApiKeyNotAuthorizedError;
    persistence: ApiKeyPersistenceError;
    domain: DomainError;
}

type RepositoryError = ICreateApiKeyRepositoryErrors[keyof ICreateApiKeyRepositoryErrors];

export interface ICreateApiKeyRepository {
    execute(data: ICreateApiKeyData): Promise<Result<ApiKey, RepositoryError>>;
}

export const CreateApiKeyRepository = createAbstraction<ICreateApiKeyRepository>(
    "AccessManagement/CreateApiKeyRepository"
);

export namespace CreateApiKeyRepository {
    export type Interface = ICreateApiKeyRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<ApiKey, RepositoryError>>;
}

// Gateway

export interface ICreateApiKeyGateway {
    execute(data: ICreateApiKeyData): Promise<ApiKey>;
}

export const CreateApiKeyGateway = createAbstraction<ICreateApiKeyGateway>(
    "AccessManagement/CreateApiKeyGateway"
);

export namespace CreateApiKeyGateway {
    export type Interface = ICreateApiKeyGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<ApiKey>;
}
