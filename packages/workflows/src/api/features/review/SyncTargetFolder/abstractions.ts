import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { ReviewNotFoundError } from "~/api/domain/review/errors.js";
import type { ReviewPersistenceError } from "~/api/domain/review/errors.js";

export interface SyncTargetFolderInput {
    model: string;
    targetId: string;
    folder: string | null;
    folderType: string;
}

export interface SyncTargetFolderResult {
    updatedReviewIds: string[];
}

export interface ISyncTargetFolderUseCaseErrors {
    notFound: ReviewNotFoundError;
    persistence: ReviewPersistenceError;
}

type UseCaseError = ISyncTargetFolderUseCaseErrors[keyof ISyncTargetFolderUseCaseErrors];

export interface ISyncTargetFolderUseCase {
    execute(input: SyncTargetFolderInput): Promise<Result<SyncTargetFolderResult, UseCaseError>>;
}

export const SyncTargetFolderUseCase =
    createAbstraction<ISyncTargetFolderUseCase>("SyncTargetFolderUseCase");

export namespace SyncTargetFolderUseCase {
    export type Interface = ISyncTargetFolderUseCase;
    export type Input = SyncTargetFolderInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<SyncTargetFolderResult, UseCaseError>>;
}
