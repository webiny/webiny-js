import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { UploadedFileDto } from "~/admin/domain/types.js";
import type { UploadProgressDto } from "~/admin/domain/types.js";

export interface UploadFileParams {
    file: File;
    // The folder the agent asked for; the root when it didn't.
    folderId: string | null;
    onProgress?: (progress: UploadProgressDto) => void;
}

// Gateway

/** File Manager's own upload: straight to storage, then the file's record, as the signed-in person. */
export interface IFileUploadGateway {
    upload(params: UploadFileParams): Promise<UploadedFileDto>;
}

export const FileUploadGateway = createAbstraction<IFileUploadGateway>("Mcp/FileUploadGateway");

export namespace FileUploadGateway {
    export type Interface = IFileUploadGateway;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type UploadParams = UploadFileParams;
}

// Upload

export interface IUploadFileErrors {
    domain: DomainError;
}

type UploadError = IUploadFileErrors[keyof IUploadFileErrors];

/** Uploads the person's file to the File Manager of the tenant Admin is in. */
export interface IUploadFileUseCase {
    execute(params: UploadFileParams): Promise<Result<UploadedFileDto, UploadError>>;
}

export const UploadFileUseCase = createAbstraction<IUploadFileUseCase>("Mcp/UploadFileUseCase");

export namespace UploadFileUseCase {
    export type Interface = IUploadFileUseCase;
    export type Params = UploadFileParams;
    export type Error = UploadError;
    export type Return = Promise<Result<UploadedFileDto, UploadError>>;
}
