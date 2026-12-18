import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { FilePersistenceError } from "~/domain/file/errors.js";
import type { UserUploadNotAuthenticatedError } from "~/domain/userUpload/errors.js";
import type { UserUploadNotFoundError } from "~/domain/userUpload/errors.js";
import type { UserUploadValidationError } from "~/domain/userUpload/errors.js";

export interface MakeUserUploadPermanentInput {
    key: string;
    purpose: string;
}

export interface PermanentUserUpload {
    key: string;
    url: string;
}

export interface IMakeUserUploadPermanentUseCase {
    execute(input: MakeUserUploadPermanentInput): MakeUserUploadPermanentUseCase.Return;
}

export interface IMakeUserUploadPermanentUseCaseErrors {
    notAuthenticated: UserUploadNotAuthenticatedError;
    notFound: UserUploadNotFoundError;
    validation: UserUploadValidationError;
    persistence: FilePersistenceError;
}

type UseCaseError =
    IMakeUserUploadPermanentUseCaseErrors[keyof IMakeUserUploadPermanentUseCaseErrors];

export const MakeUserUploadPermanentUseCase = createAbstraction<IMakeUserUploadPermanentUseCase>(
    "FileManager/MakeUserUploadPermanentUseCase"
);

export namespace MakeUserUploadPermanentUseCase {
    export type Interface = IMakeUserUploadPermanentUseCase;
    export type Input = MakeUserUploadPermanentInput;
    export type Output = PermanentUserUpload;
    export type Error = UseCaseError;
    export type Return = Promise<Result<PermanentUserUpload, UseCaseError>>;
}
