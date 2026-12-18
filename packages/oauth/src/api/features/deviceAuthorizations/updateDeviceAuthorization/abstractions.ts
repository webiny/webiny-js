import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { DeviceAuthorizationDto } from "~/api/domain/types.js";

export type DeviceAuthorizationChanges = Partial<
    Pick<DeviceAuthorizationDto, "status" | "grantId" | "interval" | "lastPolledAt">
>;

export interface IUpdateDeviceAuthorizationRepositoryErrors {
    persistence: OAuthPersistenceError;
}

type RepositoryError =
    IUpdateDeviceAuthorizationRepositoryErrors[keyof IUpdateDeviceAuthorizationRepositoryErrors];

/**
 * Reads and writes the device logins of the tenant scope it is resolved from.
 * `UpdateDeviceAuthorizationUseCase` resolves it from root's, where every OAuth record lives.
 */
export interface IUpdateDeviceAuthorizationRepository {
    execute(
        deviceCodeHash: string,
        changes: DeviceAuthorizationChanges
    ): Promise<Result<void, RepositoryError>>;
}

export const UpdateDeviceAuthorizationRepository =
    createAbstraction<IUpdateDeviceAuthorizationRepository>(
        "OAuth/UpdateDeviceAuthorizationRepository"
    );

export namespace UpdateDeviceAuthorizationRepository {
    export type Interface = IUpdateDeviceAuthorizationRepository;
    export type Error = RepositoryError;
}

export interface IUpdateDeviceAuthorizationUseCaseErrors {
    persistence: OAuthPersistenceError;
}

type UseCaseError =
    IUpdateDeviceAuthorizationUseCaseErrors[keyof IUpdateDeviceAuthorizationUseCaseErrors];

/**
 * Changes what can change on a device login: the user's decision, its grant, and the device's
 * polling. OAuth records live in the root tenant, whichever tenant's scope this is used from.
 */
export interface IUpdateDeviceAuthorizationUseCase {
    execute(
        deviceCodeHash: string,
        changes: DeviceAuthorizationChanges
    ): Promise<Result<void, UseCaseError>>;
}

export const UpdateDeviceAuthorizationUseCase =
    createAbstraction<IUpdateDeviceAuthorizationUseCase>("OAuth/UpdateDeviceAuthorizationUseCase");

export namespace UpdateDeviceAuthorizationUseCase {
    export type Interface = IUpdateDeviceAuthorizationUseCase;
    export type Error = UseCaseError;
    export type Changes = DeviceAuthorizationChanges;
}
