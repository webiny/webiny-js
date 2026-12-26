import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";

/** The private CMS model the authorization requests are stored in, in the tenant scope it is resolved from. */
export interface IAuthorizationRequestModelProvider {
    get(): Promise<Result<CmsModel, OAuthPersistenceError>>;
}

export const AuthorizationRequestModelProvider =
    createAbstraction<IAuthorizationRequestModelProvider>(
        "OAuth/AuthorizationRequestModelProvider"
    );

export namespace AuthorizationRequestModelProvider {
    export type Interface = IAuthorizationRequestModelProvider;
}
