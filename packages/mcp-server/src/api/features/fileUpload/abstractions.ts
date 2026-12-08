import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { FileSummaryDto } from "@webiny/api-file-manager/domain/file/FileSummary.js";
import type {
    FileUploadRequestAdminUrlError,
    FileUploadRequestClosedError,
    FileUploadRequestFileError,
    FileUploadRequestLimitError,
    FileUploadRequestNotConnectedError,
    FileUploadRequestNotFoundError,
    FileUploadRequestPersistenceError,
    FileUploadRequestTenantError
} from "~/api/domain/errors.js";
import type { FileUploadRequestPersonView } from "~/api/domain/FileUploadRequest.js";
import type { FileUploadRequestProgress } from "~/api/domain/FileUploadRequest.js";

// Request

export interface RequestFileUploadInput {
    name?: string;
    folderId?: string;
    note?: string;
}

export interface RequestedFileUpload {
    id: string;
    // The Admin page the person uploads the file on.
    url: string;
    // ISO 8601.
    expiresAt: string;
}

export interface IRequestFileUploadErrors {
    notConnected: FileUploadRequestNotConnectedError;
    adminUrl: FileUploadRequestAdminUrlError;
    limit: FileUploadRequestLimitError;
    persistence: FileUploadRequestPersistenceError;
}

type RequestError = IRequestFileUploadErrors[keyof IRequestFileUploadErrors];

/**
 * An MCP agent asks the person it acts for to upload a file in Admin, in the tenant the call runs
 * in. Returns the link to hand them. Only an MCP connection can ask, and a person has at most
 * `FileUploadRequest.OPEN_LIMIT` open requests.
 */
export interface IRequestFileUploadUseCase {
    execute(input: RequestFileUploadInput): Promise<Result<RequestedFileUpload, RequestError>>;
}

export const RequestFileUploadUseCase = createAbstraction<IRequestFileUploadUseCase>(
    "Mcp/RequestFileUploadUseCase"
);

export namespace RequestFileUploadUseCase {
    export type Interface = IRequestFileUploadUseCase;
    export type Input = RequestFileUploadInput;
    export type Output = RequestedFileUpload;
    export type Error = RequestError;
}

// Check (the agent)

export interface FileUploadRequestCheck {
    id: string;
    status: FileUploadRequestProgress;
    // ISO 8601.
    expiresAt: string;
    // The person's file, once `uploaded`.
    file: FileSummaryDto | null;
}

export interface ICheckFileUploadRequestErrors {
    notConnected: FileUploadRequestNotConnectedError;
    notFound: FileUploadRequestNotFoundError;
    wrongTenant: FileUploadRequestTenantError;
    file: FileUploadRequestFileError;
    persistence: FileUploadRequestPersistenceError;
}

type CheckError = ICheckFileUploadRequestErrors[keyof ICheckFileUploadRequestErrors];

/**
 * The agent checks on its request: still waiting, expired, or the person's file. Only the
 * connection that made a request can read it, from a call in the request's tenant.
 */
export interface ICheckFileUploadRequestUseCase {
    execute(id: string): Promise<Result<FileUploadRequestCheck, CheckError>>;
}

export const CheckFileUploadRequestUseCase = createAbstraction<ICheckFileUploadRequestUseCase>(
    "Mcp/CheckFileUploadRequestUseCase"
);

export namespace CheckFileUploadRequestUseCase {
    export type Interface = ICheckFileUploadRequestUseCase;
    export type Output = FileUploadRequestCheck;
    export type Error = CheckError;
}

// Open (the person)

export interface IOpenFileUploadRequestErrors {
    notFound: FileUploadRequestNotFoundError;
    persistence: FileUploadRequestPersistenceError;
}

type OpenError = IOpenFileUploadRequestErrors[keyof IOpenFileUploadRequestErrors];

/**
 * What Admin's upload page shows: a request made of the signed-in person, in any tenant, so the
 * page can switch to the request's tenant before the person uploads.
 */
export interface IOpenFileUploadRequestUseCase {
    execute(id: string): Promise<Result<FileUploadRequestPersonView, OpenError>>;
}

export const OpenFileUploadRequestUseCase = createAbstraction<IOpenFileUploadRequestUseCase>(
    "Mcp/OpenFileUploadRequestUseCase"
);

export namespace OpenFileUploadRequestUseCase {
    export type Interface = IOpenFileUploadRequestUseCase;
    export type Error = OpenError;
}

// Complete (the person)

export interface ICompleteFileUploadRequestErrors {
    notFound: FileUploadRequestNotFoundError;
    closed: FileUploadRequestClosedError;
    wrongTenant: FileUploadRequestTenantError;
    file: FileUploadRequestFileError;
    persistence: FileUploadRequestPersistenceError;
}

type CompleteError = ICompleteFileUploadRequestErrors[keyof ICompleteFileUploadRequestErrors];

/**
 * The person answers a request with the file they just uploaded in File Manager. Only the person
 * the request was made of, in the request's tenant, while it is open, with a file that exists there.
 */
export interface ICompleteFileUploadRequestUseCase {
    execute(
        id: string,
        fileId: string
    ): Promise<Result<FileUploadRequestPersonView, CompleteError>>;
}

export const CompleteFileUploadRequestUseCase =
    createAbstraction<ICompleteFileUploadRequestUseCase>("Mcp/CompleteFileUploadRequestUseCase");

export namespace CompleteFileUploadRequestUseCase {
    export type Interface = ICompleteFileUploadRequestUseCase;
    export type Error = CompleteError;
}
