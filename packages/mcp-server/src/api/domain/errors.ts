import { BaseError } from "@webiny/feature/api";
import type { McpChallenge } from "./McpChallenge.js";
import { FILE_UPLOAD_REQUEST_CLOSED } from "~/shared/errors.js";
import { FILE_UPLOAD_REQUEST_NOT_FOUND } from "~/shared/errors.js";
import { FILE_UPLOAD_REQUEST_WRONG_TENANT } from "~/shared/errors.js";

/** A request to the MCP endpoint without a token it can use. Answered with a 401 and the challenge. */
export class McpUnauthorizedError extends BaseError {
    override readonly code = "Mcp/Request/Unauthorized" as const;

    constructor(public readonly challenge: McpChallenge) {
        super({ message: challenge.description });
    }
}

/** A tool the endpoint doesn't offer: never registered, limited to the assistant, or hidden. */
export class McpUnknownToolError extends BaseError<{ name: string }> {
    override readonly code = "Mcp/Tool/Unknown" as const;

    constructor(name: string) {
        super({
            message: `There is no tool "${name}". Call tools/list for the tools this server offers.`,
            data: { name }
        });
    }
}

/**
 * A call on a connection that covers several tenants that names no tenant, or one the connection
 * doesn't cover. The tool never runs.
 */
export class McpToolTenantError extends BaseError {
    override readonly code = "Mcp/Tool/InvalidTenant" as const;

    constructor(message: string) {
        super({ message });
    }
}

/** Arguments that don't match a tool's input schema. The handler is never built for them. */
export class McpInvalidToolInputError extends BaseError<{ name: string }> {
    override readonly code = "Mcp/Tool/InvalidInput" as const;

    constructor(name: string, reason: string) {
        super({
            message: `Invalid arguments for "${name}": ${reason}`,
            data: { name }
        });
    }
}

/**
 * An upload request that doesn't exist, or that the caller may not see: another connection's, or
 * another person's. The two look the same, so a request id says nothing about who made it.
 */
export class FileUploadRequestNotFoundError extends BaseError<{ id: string }> {
    override readonly code = FILE_UPLOAD_REQUEST_NOT_FOUND;

    constructor(id: string) {
        super({
            message: `There is no upload request "${id}".`,
            data: { id }
        });
    }
}

/** An upload request that can't take a file any more: it expired, or it already has one. */
export class FileUploadRequestClosedError extends BaseError<{ id: string }> {
    override readonly code = FILE_UPLOAD_REQUEST_CLOSED;

    constructor(id: string, reason: "expired" | "uploaded") {
        super({ message: FileUploadRequestClosedError.describe(id, reason), data: { id } });
    }

    private static describe(id: string, reason: "expired" | "uploaded"): string {
        if (reason === "expired") {
            return `Upload request "${id}" has expired. Ask the agent for a new link.`;
        }
        return `A file was already uploaded for request "${id}".`;
    }
}

/** The person answering an upload request is in another tenant than the one it was made in. */
export class FileUploadRequestTenantError extends BaseError<{ id: string; tenant: string }> {
    override readonly code = FILE_UPLOAD_REQUEST_WRONG_TENANT;

    constructor(id: string, tenant: string) {
        super({
            message: `Upload request "${id}" is for tenant "${tenant}". Switch to it to upload the file.`,
            data: { id, tenant }
        });
    }
}

/** Only an MCP connection can hand a person an upload link: there has to be an agent waiting. */
export class FileUploadRequestNotConnectedError extends BaseError {
    override readonly code = "Mcp/FileUploadRequest/NotConnected" as const;

    constructor() {
        super({
            message: "Only an agent connected through MCP can request a file upload."
        });
    }
}

/** Too many open upload requests for one person. */
export class FileUploadRequestLimitError extends BaseError<{ limit: number }> {
    override readonly code = "Mcp/FileUploadRequest/Limit" as const;

    constructor(limit: number) {
        super({
            message: `There are already ${limit} open upload requests. Wait for the user to answer them, or for them to expire, before asking for another file.`,
            data: { limit }
        });
    }
}

/** The file named when completing an upload request doesn't exist in the request's tenant. */
export class FileUploadRequestFileError extends BaseError<{ id: string; fileId: string }> {
    override readonly code = "Mcp/FileUploadRequest/InvalidFile" as const;

    constructor(id: string, fileId: string, reason: string) {
        super({
            message: `File "${fileId}" can't complete upload request "${id}": ${reason}`,
            data: { id, fileId }
        });
    }
}

/** Reading or writing upload requests failed in storage. */
export class FileUploadRequestPersistenceError extends BaseError {
    override readonly code = "Mcp/FileUploadRequest/PersistenceError" as const;

    constructor(message: string) {
        super({ message });
    }

    static from(error: unknown): FileUploadRequestPersistenceError {
        if (error instanceof Error) {
            return new FileUploadRequestPersistenceError(error.message);
        }
        return new FileUploadRequestPersistenceError(String(error));
    }
}

/** The deployment doesn't know Admin's URL, so it can't link a person to the upload page. */
export class FileUploadRequestAdminUrlError extends BaseError {
    override readonly code = "Mcp/FileUploadRequest/AdminUrlUnknown" as const;

    constructor() {
        super({
            message:
                "This deployment doesn't know its Admin URL, so it can't link to the upload page. Use another way to add the file."
        });
    }
}
