import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { IListCache } from "~/features/listCache/index.js";
import type { ApiKeyNotAuthorizedError } from "~/domain/apiKey/errors.js";
import type { ApiKey } from "../../types.js";

export const ApiKeysListCache = createAbstraction<IListCache<ApiKey>>(
    "AccessManagement/ApiKeysListCache"
);

export namespace ApiKeysListCache {
    export type Interface = IListCache<ApiKey>;
}

export interface IListApiKeysGatewayResult {
    data: ApiKey[];
}

// Use Case

export interface IListApiKeysErrors {
    notAuthorized: ApiKeyNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListApiKeysErrors[keyof IListApiKeysErrors];

export interface IListApiKeysUseCase {
    execute(): Promise<Result<IListApiKeysGatewayResult, UseCaseError>>;
}

export const ListApiKeysUseCase = createAbstraction<IListApiKeysUseCase>(
    "AccessManagement/ListApiKeysUseCase"
);

export namespace ListApiKeysUseCase {
    export type Interface = IListApiKeysUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<IListApiKeysGatewayResult, UseCaseError>>;
}

// Repository

export interface IListApiKeysRepositoryErrors {
    notAuthorized: ApiKeyNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IListApiKeysRepositoryErrors[keyof IListApiKeysRepositoryErrors];

export interface IListApiKeysRepository {
    execute(): Promise<Result<IListApiKeysGatewayResult, RepositoryError>>;
}

export const ListApiKeysRepository = createAbstraction<IListApiKeysRepository>(
    "AccessManagement/ListApiKeysRepository"
);

export namespace ListApiKeysRepository {
    export type Interface = IListApiKeysRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<IListApiKeysGatewayResult, RepositoryError>>;
}

// Gateway

export interface IListApiKeysGateway {
    execute(): Promise<IListApiKeysGatewayResult>;
}

export const ListApiKeysGateway = createAbstraction<IListApiKeysGateway>(
    "AccessManagement/ListApiKeysGateway"
);

export namespace ListApiKeysGateway {
    export type Interface = IListApiKeysGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<IListApiKeysGatewayResult>;
}
