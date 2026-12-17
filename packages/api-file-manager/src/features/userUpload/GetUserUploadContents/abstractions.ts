import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { FilePersistenceError } from "~/domain/file/errors.js";
import type { UserUploadNotAuthenticatedError } from "~/domain/userUpload/errors.js";
import type { UserUploadNotFoundError } from "~/domain/userUpload/errors.js";

export interface GetUserUploadContentsInput {
    /** The key `GetUserUploadPayloadUseCase` returned for the upload. */
    key: string;
}

export interface UserUploadContents {
    key: string;
    contents: Buffer;
}

export interface IGetUserUploadContentsUseCase {
    execute(input: GetUserUploadContentsInput): GetUserUploadContentsUseCase.Return;
}

export interface IGetUserUploadContentsUseCaseErrors {
    notAuthenticated: UserUploadNotAuthenticatedError;
    notFound: UserUploadNotFoundError;
    persistence: FilePersistenceError;
}

type UseCaseError = IGetUserUploadContentsUseCaseErrors[keyof IGetUserUploadContentsUseCaseErrors];

/**
 * The bytes of a file the caller uploaded without File Manager, permanent or temporary. Only the
 * owner can read one: another user's key fails as `notFound`, the same as a deleted file.
 */
export const GetUserUploadContentsUseCase = createAbstraction<IGetUserUploadContentsUseCase>(
    "FileManager/GetUserUploadContentsUseCase"
);

export namespace GetUserUploadContentsUseCase {
    export type Interface = IGetUserUploadContentsUseCase;
    export type Input = GetUserUploadContentsInput;
    export type Contents = UserUploadContents;
    export type Error = UseCaseError;
    export type Return = Promise<Result<UserUploadContents, UseCaseError>>;
}
