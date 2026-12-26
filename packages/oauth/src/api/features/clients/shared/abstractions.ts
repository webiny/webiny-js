import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";

/** The private CMS model the registered clients are stored in, in the tenant scope it is resolved from. */
export interface IClientModelProvider {
    get(): Promise<Result<CmsModel, OAuthPersistenceError>>;
}

export const ClientModelProvider = createAbstraction<IClientModelProvider>(
    "OAuth/ClientModelProvider"
);

export namespace ClientModelProvider {
    export type Interface = IClientModelProvider;
}
