import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { FilePersistenceError } from "~/domain/file/errors.js";

/** The tenant's private pending-upload model. */
export interface IPendingUploadModelProvider {
    get(): Promise<Result<CmsModel, FilePersistenceError>>;
}

export const PendingUploadModelProvider = createAbstraction<IPendingUploadModelProvider>(
    "FileManager/PendingUploadModelProvider"
);

export namespace PendingUploadModelProvider {
    export type Interface = IPendingUploadModelProvider;
}
