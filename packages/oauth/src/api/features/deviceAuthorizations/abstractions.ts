import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { DeviceAuthorization } from "~/api/domain/DeviceAuthorization.js";
import type { DeviceAuthorizationDto } from "~/api/domain/types.js";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";

export interface IDeviceAuthorizationRepositoryErrors {
    persistence: OAuthPersistenceError;
}

type RepositoryError =
    IDeviceAuthorizationRepositoryErrors[keyof IDeviceAuthorizationRepositoryErrors];

export type DeviceAuthorizationChanges = Partial<
    Pick<DeviceAuthorizationDto, "status" | "grantId" | "tenant" | "interval" | "lastPolledAt">
>;

/**
 * Device logins (RFC 8628), by the hash of the device code, which the device polls with, or by the
 * user code, which the user types in Admin. An expired login reads as `null`.
 */
export interface IDeviceAuthorizationRepository {
    create(authorization: DeviceAuthorization): Promise<Result<void, RepositoryError>>;
    get(deviceCodeHash: string): Promise<Result<DeviceAuthorization | null, RepositoryError>>;
    // `userCode` normalized: upper case, no separator.
    getByUserCode(userCode: string): Promise<Result<DeviceAuthorization | null, RepositoryError>>;
    update(
        deviceCodeHash: string,
        changes: DeviceAuthorizationChanges
    ): Promise<Result<void, RepositoryError>>;
    delete(deviceCodeHash: string): Promise<Result<void, RepositoryError>>;
}

export const DeviceAuthorizationRepository = createAbstraction<IDeviceAuthorizationRepository>(
    "OAuth/DeviceAuthorizationRepository"
);

export namespace DeviceAuthorizationRepository {
    export type Interface = IDeviceAuthorizationRepository;
    export type Error = RepositoryError;
    export type Changes = DeviceAuthorizationChanges;
}
