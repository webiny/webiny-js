import { createAbstraction } from "@webiny/feature/api";
import type { FileData } from "~/features/upload/types.js";
import type { UploadPayloadResponse } from "~/features/upload/types.js";
import type { FileManagerSettings } from "~/domain/settings/types.js";

export interface IGetUploadPayloadOptions {
    /**
     * The file id, when it was provided by the client (not generated on the server).
     */
    clientId?: string;
    /**
     * How long the upload URL stays valid, in seconds. Defaults to 60: Admin uploads right away,
     * while an AI agent takes a few turns to send the file.
     */
    expiresIn?: number;
    /**
     * The largest size the upload may have, in bytes, when it is smaller than the settings' own
     * `uploadMaxFileSize`. Read through `UploadSizeRange`.
     */
    maxFileSize?: number;
}

export interface IGetUploadPayloadUseCase {
    execute(
        file: FileData,
        settings: FileManagerSettings,
        options?: IGetUploadPayloadOptions
    ): Promise<UploadPayloadResponse>;
}

/**
 * Where and how a client sends a file's bytes straight to storage: on AWS a presigned S3 POST whose
 * policy enforces the upload size settings, on standalone the upload route with a signed token.
 * It creates no file record; the client creates it once the bytes are stored.
 */
export const GetUploadPayloadUseCase =
    createAbstraction<IGetUploadPayloadUseCase>("GetUploadPayloadUseCase");

export namespace GetUploadPayloadUseCase {
    export type Interface = IGetUploadPayloadUseCase;
    export type Options = IGetUploadPayloadOptions;
}
