import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { WorkflowSettings } from "~/api/domain/settings/types.js";
import type { WorkflowLookupError } from "~/api/domain/workflow/errors.js";
import type { WorkflowsNotAuthenticatedError } from "~/api/domain/permissions/errors.js";
import type { WorkflowsNotAuthorizedError } from "~/api/domain/permissions/errors.js";
import type { GetWorkflowSettingsUseCase } from "~/api/features/settings/GetWorkflowSettings/index.js";

export interface GetWorkflowSettingsForEditorInput {
    includeExpired?: boolean | null;
}

export interface IGetWorkflowSettingsForEditorUseCaseErrors {
    notAuthenticated: WorkflowsNotAuthenticatedError;
    notAuthorized: WorkflowsNotAuthorizedError;
    lookup: WorkflowLookupError;
    get: GetWorkflowSettingsUseCase.Error;
}

type UseCaseError =
    IGetWorkflowSettingsForEditorUseCaseErrors[keyof IGetWorkflowSettingsForEditorUseCaseErrors];

export interface IGetWorkflowSettingsForEditorUseCase {
    execute(
        input?: GetWorkflowSettingsForEditorInput
    ): Promise<Result<WorkflowSettings, UseCaseError>>;
}

export const GetWorkflowSettingsForEditorUseCase =
    createAbstraction<IGetWorkflowSettingsForEditorUseCase>("GetWorkflowSettingsForEditorUseCase");

export namespace GetWorkflowSettingsForEditorUseCase {
    export type Interface = IGetWorkflowSettingsForEditorUseCase;
    export type Input = GetWorkflowSettingsForEditorInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<WorkflowSettings, UseCaseError>>;
}
