import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { ReviewNotFoundError } from "~/api/domain/review/errors.js";
import type { ReviewPersistenceError } from "~/api/domain/review/errors.js";

export interface SyncTargetFolderInput {
    /** Namespace id, e.g. "cms.article" or "wb.page". */
    model: string;
    /** The target (entry or page id, not a revision id) whose folder changed. */
    targetId: string;
    /** The folder the target is in now; `null` is the root folder. */
    folder: string | null;
    /** The folder type, e.g. "cms:article". */
    folderType: string;
}

export interface SyncTargetFolderResult {
    /** The active reviews whose stored folder was changed. */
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

/**
 * Writes the target's current folder into `targetContext.folder` of its active reviews (any
 * revision), so the folder-based list read filter follows a target that moved. Internal (D132):
 * called by the app adapters' after-move and after-update handlers, with explicit params and no
 * permission checks.
 *
 * Bypasses the single save path (D19) on purpose, like `DeleteTargetReviewsUseCase`: the folder is
 * not review state, so it writes through `ReviewRepository.update` directly. `system.workflow` on
 * the target is not rewritten, no review event is published and `lastChangedOn` stays.
 */
export const SyncTargetFolderUseCase =
    createAbstraction<ISyncTargetFolderUseCase>("SyncTargetFolderUseCase");

export namespace SyncTargetFolderUseCase {
    export type Interface = ISyncTargetFolderUseCase;
    export type Input = SyncTargetFolderInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<SyncTargetFolderResult, UseCaseError>>;
}
