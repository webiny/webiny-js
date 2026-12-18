import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";

/** The private CMS model the device logins are stored in, in the tenant scope it is resolved from. */
export interface IDeviceAuthorizationModelProvider {
    get(): Promise<Result<CmsModel, OAuthPersistenceError>>;
}

export const DeviceAuthorizationModelProvider =
    createAbstraction<IDeviceAuthorizationModelProvider>("OAuth/DeviceAuthorizationModelProvider");

export namespace DeviceAuthorizationModelProvider {
    export type Interface = IDeviceAuthorizationModelProvider;
}
