import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { WorkflowSettings } from "~/domain/settings/types.js";
import type { WorkflowSettingsInput } from "~/domain/settings/types.js";
import type { WorkflowLookupError } from "~/domain/workflow/errors.js";
import type { WorkflowsNotAuthenticatedError } from "~/domain/permissions/errors.js";
import type { WorkflowsNotAuthorizedError } from "~/domain/permissions/errors.js";
import type { SaveWorkflowSettingsUseCase } from "~/features/settings/SaveWorkflowSettings/index.js";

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

/**
 * Save the settings, merged per field, last save wins per list (spec 4.4, D106, D133 point 2, R97): needs
 * `workflows.editor`. The shared `updateSettings` GraphQL operation calls this.
 */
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
