import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { UploadPayloadResponse } from "~/features/upload/types.js";
import type { FilePersistenceError } from "~/domain/file/errors.js";
import type { UserUploadNotAuthenticatedError } from "~/domain/userUpload/errors.js";
import type { UserUploadValidationError } from "~/domain/userUpload/errors.js";

export interface GetUserUploadPayloadInput {
    /** A registered `UserUploadPurpose` name. */
    purpose: string;
    name: string;
    /** The MIME type. When empty, it comes from the name's extension. */
    type?: string;
    /** In bytes. */
    size: number;
}

export interface IGetUserUploadPayloadUseCase {
    execute(input: GetUserUploadPayloadInput): GetUserUploadPayloadUseCase.Return;
}

export interface IGetUserUploadPayloadUseCaseErrors {
    notAuthenticated: UserUploadNotAuthenticatedError;
    validation: UserUploadValidationError;
    persistence: FilePersistenceError;
}

type UseCaseError = IGetUserUploadPayloadUseCaseErrors[keyof IGetUserUploadPayloadUseCaseErrors];

/**
 * What the client needs to upload one file for a purpose straight to storage, in the caller's own
 * folder. The server picks the key and puts it in the payload, so the client can't write anywhere
 * else. No File Manager record is created, now or after the upload.
 */
export const GetUserUploadPayloadUseCase = createAbstraction<IGetUserUploadPayloadUseCase>(
    "FileManager/GetUserUploadPayloadUseCase"
);

export namespace GetUserUploadPayloadUseCase {
    export type Interface = IGetUserUploadPayloadUseCase;
    export type Input = GetUserUploadPayloadInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<UploadPayloadResponse, UseCaseError>>;
}
