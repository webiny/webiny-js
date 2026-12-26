import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { DownloadedFile } from "~/domain/fileImport/DownloadedFile.js";
import type { FileImportUrl } from "~/domain/fileImport/FileImportUrl.js";
import type { FileDownloadError } from "~/domain/fileImport/errors.js";

// HostResolver

export interface ResolvedHostAddress {
    address: string;
    family: 4 | 6;
}

/**
 * Looks a host name up in DNS, returning every address it has. Rejects when the name doesn't
 * resolve. Separate from the transport so a download can check every address before it connects.
 */
export interface IHostResolver {
    resolve(hostname: string): Promise<ResolvedHostAddress[]>;
}

export const HostResolver = createAbstraction<IHostResolver>("FileManager/FileImport/HostResolver");

export namespace HostResolver {
    export type Interface = IHostResolver;
    export type Address = ResolvedHostAddress;
}

// HttpsTransport

export interface HttpsTransportRequest {
    url: string;
    // The address the host was checked to resolve to: the connection goes there, not to a new lookup.
    address: string;
    family: 4 | 6;
    signal: AbortSignal;
}

export interface HttpsTransportResponse {
    statusCode: number;
    location: string | null;
    contentType: string | null;
    contentLength: number | null;
    body: AsyncIterable<Uint8Array>;
    // Stops reading the body and closes the connection.
    discard(): void;
}

/**
 * One HTTPS GET, connecting to an address given up front. Rejects on a network error, and when
 * the signal aborts before the response starts.
 */
export interface IHttpsTransport {
    get(request: HttpsTransportRequest): Promise<HttpsTransportResponse>;
}

export const HttpsTransport = createAbstraction<IHttpsTransport>(
    "FileManager/FileImport/HttpsTransport"
);

export namespace HttpsTransport {
    export type Interface = IHttpsTransport;
    export type Request = HttpsTransportRequest;
    export type Response = HttpsTransportResponse;
}

// RemoteFileDownloader

export interface RemoteFileDownloadParams {
    url: FileImportUrl;
    maxBytes: number;
    timeoutMs: number;
}

/**
 * Downloads a file from the public internet for an import. It connects only to public addresses,
 * checked for every redirect it follows, and stops at `maxBytes` and `timeoutMs`.
 */
export interface IRemoteFileDownloader {
    download(params: RemoteFileDownloadParams): Promise<Result<DownloadedFile, FileDownloadError>>;
}

export const RemoteFileDownloader = createAbstraction<IRemoteFileDownloader>(
    "FileManager/FileImport/RemoteFileDownloader"
);

export namespace RemoteFileDownloader {
    export type Interface = IRemoteFileDownloader;
    export type Params = RemoteFileDownloadParams;
    export type Error = FileDownloadError;
}
