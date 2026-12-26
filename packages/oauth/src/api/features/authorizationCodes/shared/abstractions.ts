import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";

/** The private CMS model the authorization codes are stored in, in the tenant scope it is resolved from. */
export interface IAuthorizationCodeModelProvider {
    get(): Promise<Result<CmsModel, OAuthPersistenceError>>;
}

export const AuthorizationCodeModelProvider = createAbstraction<IAuthorizationCodeModelProvider>(
    "OAuth/AuthorizationCodeModelProvider"
);

export namespace AuthorizationCodeModelProvider {
    export type Interface = IAuthorizationCodeModelProvider;
}
