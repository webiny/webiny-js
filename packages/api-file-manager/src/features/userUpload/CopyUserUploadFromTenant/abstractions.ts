import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { FilePersistenceError } from "~/domain/file/errors.js";
import type { UserUploadNotFoundError } from "~/domain/userUpload/errors.js";
import type { PermanentUserUpload } from "~/features/userUpload/MakeUserUploadPermanent/abstractions.js";

export interface CopyUserUploadFromTenantInput {
    // A permanent upload's key, stored by any tenant.
    key: string;
    purpose: string;
}

export interface ICopyUserUploadFromTenantUseCase {
    execute(input: CopyUserUploadFromTenantInput): CopyUserUploadFromTenantUseCase.Return;
}

export interface ICopyUserUploadFromTenantUseCaseErrors {
    notFound: UserUploadNotFoundError;
    persistence: FilePersistenceError;
}

type UseCaseError =
    ICopyUserUploadFromTenantUseCaseErrors[keyof ICopyUserUploadFromTenantUseCaseErrors];

/**
 * Gives the current tenant its own copy of a permanent upload another tenant stores, under a new
 * id. Each tenant then deletes only its own files. An upload the current tenant already stores
 * is returned as it is.
 *
 * Internal: it checks no permissions. The caller decides whose upload may be copied.
 */
export const CopyUserUploadFromTenantUseCase = createAbstraction<ICopyUserUploadFromTenantUseCase>(
    "FileManager/CopyUserUploadFromTenantUseCase"
);

export namespace CopyUserUploadFromTenantUseCase {
    export type Interface = ICopyUserUploadFromTenantUseCase;
    export type Input = CopyUserUploadFromTenantInput;
    export type Output = PermanentUserUpload;
    export type Error = UseCaseError;
    export type Return = Promise<Result<PermanentUserUpload, UseCaseError>>;
}
