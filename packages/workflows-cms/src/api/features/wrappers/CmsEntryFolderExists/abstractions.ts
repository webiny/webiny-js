import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { WorkflowsNotAuthenticatedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { WorkflowsNotAuthorizedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { WorkflowPersistenceError } from "@webiny/workflows/api/domain/workflow/errors.js";

export interface CmsEntryFolderExistsInput {
    id: string;
    type: string;
}

export interface ICmsEntryFolderExistsUseCaseErrors {
    notAuthenticated: WorkflowsNotAuthenticatedError;
    notAuthorized: WorkflowsNotAuthorizedError;
    persistence: WorkflowPersistenceError;
}

type UseCaseError = ICmsEntryFolderExistsUseCaseErrors[keyof ICmsEntryFolderExistsUseCaseErrors];

export interface ICmsEntryFolderExistsUseCase {
    execute(input: CmsEntryFolderExistsInput): Promise<Result<boolean, UseCaseError>>;
}

export const CmsEntryFolderExistsUseCase = createAbstraction<ICmsEntryFolderExistsUseCase>(
    "CmsEntryFolderExistsUseCase"
);

export namespace CmsEntryFolderExistsUseCase {
    export type Interface = ICmsEntryFolderExistsUseCase;
    export type Input = CmsEntryFolderExistsInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<boolean, UseCaseError>>;
}
