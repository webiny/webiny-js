import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";

/** The private CMS model the refresh tokens are stored in, in the tenant scope it is resolved from. */
export interface IRefreshTokenModelProvider {
    get(): Promise<Result<CmsModel, OAuthPersistenceError>>;
}

export const RefreshTokenModelProvider = createAbstraction<IRefreshTokenModelProvider>(
    "OAuth/RefreshTokenModelProvider"
);

export namespace RefreshTokenModelProvider {
    export type Interface = IRefreshTokenModelProvider;
}
