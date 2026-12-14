import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { DeviceAuthorization } from "~/api/domain/DeviceAuthorization.js";

export interface ICreateDeviceAuthorizationRepositoryErrors {
    persistence: OAuthPersistenceError;
}

type RepositoryError =
    ICreateDeviceAuthorizationRepositoryErrors[keyof ICreateDeviceAuthorizationRepositoryErrors];

/**
 * Reads and writes the device logins of the tenant scope it is resolved from.
 * `CreateDeviceAuthorizationUseCase` resolves it from root's, where every OAuth record lives.
 */
export interface ICreateDeviceAuthorizationRepository {
    execute(authorization: DeviceAuthorization): Promise<Result<void, RepositoryError>>;
}

export const CreateDeviceAuthorizationRepository =
    createAbstraction<ICreateDeviceAuthorizationRepository>(
        "OAuth/CreateDeviceAuthorizationRepository"
    );

export namespace CreateDeviceAuthorizationRepository {
    export type Interface = ICreateDeviceAuthorizationRepository;
    export type Error = RepositoryError;
}

export interface ICreateDeviceAuthorizationUseCaseErrors {
    persistence: OAuthPersistenceError;
}

type UseCaseError =
    ICreateDeviceAuthorizationUseCaseErrors[keyof ICreateDeviceAuthorizationUseCaseErrors];

/**
 * Stores a new device login (RFC 8628), under the hash of its device code. OAuth records live in
 * the root tenant, whichever tenant's scope this is used from.
 */
export interface ICreateDeviceAuthorizationUseCase {
    execute(authorization: DeviceAuthorization): Promise<Result<void, UseCaseError>>;
}

export const CreateDeviceAuthorizationUseCase =
    createAbstraction<ICreateDeviceAuthorizationUseCase>("OAuth/CreateDeviceAuthorizationUseCase");

export namespace CreateDeviceAuthorizationUseCase {
    export type Interface = ICreateDeviceAuthorizationUseCase;
    export type Error = UseCaseError;
}
