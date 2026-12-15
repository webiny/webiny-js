import { createAbstraction, type Result } from "@webiny/feature/api";
import type { WorkflowSettings, WorkflowSettingsInput } from "~/api/domain/settings/types.js";
import type { WorkflowLookupError } from "~/api/domain/workflow/errors.js";
import type {
    WorkflowsNotAuthenticatedError,
    WorkflowsNotAuthorizedError
} from "~/api/domain/permissions/errors.js";
import type { SaveWorkflowSettingsUseCase } from "~/api/features/settings/SaveWorkflowSettings/index.js";

export interface ISaveWorkflowSettingsForEditorUseCaseErrors {
    notAuthenticated: WorkflowsNotAuthenticatedError;
    notAuthorized: WorkflowsNotAuthorizedError;
    lookup: WorkflowLookupError;
    save: SaveWorkflowSettingsUseCase.Error;
}

type UseCaseError =
    ISaveWorkflowSettingsForEditorUseCaseErrors[keyof ISaveWorkflowSettingsForEditorUseCaseErrors];

export interface ISaveWorkflowSettingsForEditorUseCase {
    execute(input: WorkflowSettingsInput): Promise<Result<WorkflowSettings, UseCaseError>>;
}

export const SaveWorkflowSettingsForEditorUseCase =
    createAbstraction<ISaveWorkflowSettingsForEditorUseCase>(
        "SaveWorkflowSettingsForEditorUseCase"
    );

export namespace SaveWorkflowSettingsForEditorUseCase {
    export type Interface = ISaveWorkflowSettingsForEditorUseCase;
    export type Input = WorkflowSettingsInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<WorkflowSettings, UseCaseError>>;
}
