import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { FileUploadRequest } from "~/admin/domain/FileUploadRequest.js";
import type { FileUploadRequestNotFoundError } from "~/admin/domain/errors.js";
import type { FileUploadRequestDto } from "~/admin/domain/types.js";

// Gateway

export interface IFileUploadRequestGateway {
    // `null` when the API answers with no request and no error.
    get(id: string): Promise<FileUploadRequestDto | null>;
    complete(id: string, fileId: string): Promise<FileUploadRequestDto>;
}

export const FileUploadRequestGateway = createAbstraction<IFileUploadRequestGateway>(
    "Mcp/FileUploadRequestGateway"
);

export namespace FileUploadRequestGateway {
    export type Interface = IFileUploadRequestGateway;
    // Thrown, never returned: the use cases turn it into a failed `Result`.
    export type Error = GatewayError;
}

// Get

export interface IGetFileUploadRequestErrors {
    notFound: FileUploadRequestNotFoundError;
    domain: DomainError;
}

type GetError = IGetFileUploadRequestErrors[keyof IGetFileUploadRequestErrors];

/** A request made of the signed-in person, in whichever tenant it is for. */
export interface IGetFileUploadRequestUseCase {
    execute(id: string): Promise<Result<FileUploadRequest, GetError>>;
}

export const GetFileUploadRequestUseCase = createAbstraction<IGetFileUploadRequestUseCase>(
    "Mcp/GetFileUploadRequestUseCase"
);

export namespace GetFileUploadRequestUseCase {
    export type Interface = IGetFileUploadRequestUseCase;
    export type Error = GetError;
    export type Return = Promise<Result<FileUploadRequest, GetError>>;
}

// Complete

export interface ICompleteFileUploadRequestErrors {
    domain: DomainError;
}

type CompleteError = ICompleteFileUploadRequestErrors[keyof ICompleteFileUploadRequestErrors];

/**
 * Answers the request with a file the person uploaded, in the request's tenant. The API refuses a
 * request that expired or already has a file, and one for another tenant.
 */
export interface ICompleteFileUploadRequestUseCase {
    execute(id: string, fileId: string): Promise<Result<FileUploadRequest, CompleteError>>;
}

export const CompleteFileUploadRequestUseCase =
    createAbstraction<ICompleteFileUploadRequestUseCase>("Mcp/CompleteFileUploadRequestUseCase");

export namespace CompleteFileUploadRequestUseCase {
    export type Interface = ICompleteFileUploadRequestUseCase;
    export type Error = CompleteError;
    export type Return = Promise<Result<FileUploadRequest, CompleteError>>;
}
