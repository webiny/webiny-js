import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";

/** The private CMS model the grants are stored in, in the tenant scope it is resolved from. */
export interface IGrantModelProvider {
    get(): Promise<Result<CmsModel, OAuthPersistenceError>>;
}

export const GrantModelProvider = createAbstraction<IGrantModelProvider>(
    "OAuth/GrantModelProvider"
);

export namespace GrantModelProvider {
    export type Interface = IGrantModelProvider;
}
