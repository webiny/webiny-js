import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { FileUploadRequestPersistenceError } from "~/api/domain/errors.js";

/** The private CMS model upload requests are stored in, in the tenant scope it is resolved from. */
export interface IFileUploadRequestModelProvider {
    get(): Promise<Result<CmsModel, FileUploadRequestPersistenceError>>;
}

export const FileUploadRequestModelProvider = createAbstraction<IFileUploadRequestModelProvider>(
    "Mcp/FileUploadRequestModelProvider"
);

export namespace FileUploadRequestModelProvider {
    export type Interface = IFileUploadRequestModelProvider;
}
