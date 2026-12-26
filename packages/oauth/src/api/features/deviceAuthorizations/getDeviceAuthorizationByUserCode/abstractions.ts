import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { DeviceAuthorization } from "~/api/domain/DeviceAuthorization.js";

export interface IGetDeviceAuthorizationByUserCodeRepositoryErrors {
    persistence: OAuthPersistenceError;
}

type RepositoryError =
    IGetDeviceAuthorizationByUserCodeRepositoryErrors[keyof IGetDeviceAuthorizationByUserCodeRepositoryErrors];

/**
 * Reads and writes the device logins of the tenant scope it is resolved from.
 * `GetDeviceAuthorizationByUserCodeUseCase` resolves it from root's, where every OAuth record
 * lives.
 */
export interface IGetDeviceAuthorizationByUserCodeRepository {
    execute(userCode: string): Promise<Result<DeviceAuthorization | null, RepositoryError>>;
}

export const GetDeviceAuthorizationByUserCodeRepository =
    createAbstraction<IGetDeviceAuthorizationByUserCodeRepository>(
        "OAuth/GetDeviceAuthorizationByUserCodeRepository"
    );

export namespace GetDeviceAuthorizationByUserCodeRepository {
    export type Interface = IGetDeviceAuthorizationByUserCodeRepository;
    export type Error = RepositoryError;
}

export interface IGetDeviceAuthorizationByUserCodeUseCaseErrors {
    persistence: OAuthPersistenceError;
}

type UseCaseError =
    IGetDeviceAuthorizationByUserCodeUseCaseErrors[keyof IGetDeviceAuthorizationByUserCodeUseCaseErrors];

/**
 * A device login by its user code, which the user types in Admin: normalized, upper case, no
 * separator. An expired login reads as `null`; of several live ones with the code, the newest.
 * OAuth records live in the root tenant, whichever tenant's scope this is used from.
 */
export interface IGetDeviceAuthorizationByUserCodeUseCase {
    execute(userCode: string): Promise<Result<DeviceAuthorization | null, UseCaseError>>;
}

export const GetDeviceAuthorizationByUserCodeUseCase =
    createAbstraction<IGetDeviceAuthorizationByUserCodeUseCase>(
        "OAuth/GetDeviceAuthorizationByUserCodeUseCase"
    );

export namespace GetDeviceAuthorizationByUserCodeUseCase {
    export type Interface = IGetDeviceAuthorizationByUserCodeUseCase;
    export type Error = UseCaseError;
}
