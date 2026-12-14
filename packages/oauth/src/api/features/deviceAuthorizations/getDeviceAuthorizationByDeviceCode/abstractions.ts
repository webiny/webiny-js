import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { DeviceAuthorization } from "~/api/domain/DeviceAuthorization.js";

export interface IGetDeviceAuthorizationByDeviceCodeRepositoryErrors {
    persistence: OAuthPersistenceError;
}

type RepositoryError =
    IGetDeviceAuthorizationByDeviceCodeRepositoryErrors[keyof IGetDeviceAuthorizationByDeviceCodeRepositoryErrors];

/**
 * Reads and writes the device logins of the tenant scope it is resolved from.
 * `GetDeviceAuthorizationByDeviceCodeUseCase` resolves it from root's, where every OAuth record
 * lives.
 */
export interface IGetDeviceAuthorizationByDeviceCodeRepository {
    execute(deviceCodeHash: string): Promise<Result<DeviceAuthorization | null, RepositoryError>>;
}

export const GetDeviceAuthorizationByDeviceCodeRepository =
    createAbstraction<IGetDeviceAuthorizationByDeviceCodeRepository>(
        "OAuth/GetDeviceAuthorizationByDeviceCodeRepository"
    );

export namespace GetDeviceAuthorizationByDeviceCodeRepository {
    export type Interface = IGetDeviceAuthorizationByDeviceCodeRepository;
    export type Error = RepositoryError;
}

export interface IGetDeviceAuthorizationByDeviceCodeUseCaseErrors {
    persistence: OAuthPersistenceError;
}

type UseCaseError =
    IGetDeviceAuthorizationByDeviceCodeUseCaseErrors[keyof IGetDeviceAuthorizationByDeviceCodeUseCaseErrors];

/**
 * A device login by the hash of its device code, which the device polls with. An expired login
 * reads as `null`. OAuth records live in the root tenant, whichever tenant's scope this is used
 * from.
 */
export interface IGetDeviceAuthorizationByDeviceCodeUseCase {
    execute(deviceCodeHash: string): Promise<Result<DeviceAuthorization | null, UseCaseError>>;
}

export const GetDeviceAuthorizationByDeviceCodeUseCase =
    createAbstraction<IGetDeviceAuthorizationByDeviceCodeUseCase>(
        "OAuth/GetDeviceAuthorizationByDeviceCodeUseCase"
    );

export namespace GetDeviceAuthorizationByDeviceCodeUseCase {
    export type Interface = IGetDeviceAuthorizationByDeviceCodeUseCase;
    export type Error = UseCaseError;
}
