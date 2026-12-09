import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";

/** The private CMS model the signing keys are stored in, in the tenant scope it is resolved from. */
export interface ISigningKeyModelProvider {
    get(): Promise<Result<CmsModel, OAuthPersistenceError>>;
}

export const SigningKeyModelProvider = createAbstraction<ISigningKeyModelProvider>(
    "OAuth/SigningKeyModelProvider"
);

export namespace SigningKeyModelProvider {
    export type Interface = ISigningKeyModelProvider;
}
