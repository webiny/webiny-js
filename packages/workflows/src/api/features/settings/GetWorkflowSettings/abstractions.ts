import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { WorkflowSettings } from "~/api/domain/settings/types.js";
import type { WorkflowSettingsPersistenceError } from "~/api/domain/settings/errors.js";

export interface GetWorkflowSettingsInput {
    includeExpired?: boolean;
}

export interface IGetWorkflowSettingsUseCaseErrors {
    persistence: WorkflowSettingsPersistenceError;
}

type UseCaseError = IGetWorkflowSettingsUseCaseErrors[keyof IGetWorkflowSettingsUseCaseErrors];

export interface IGetWorkflowSettingsUseCase {
    execute(input?: GetWorkflowSettingsInput): Promise<Result<WorkflowSettings, UseCaseError>>;
}

export const GetWorkflowSettingsUseCase = createAbstraction<IGetWorkflowSettingsUseCase>(
    "GetWorkflowSettingsUseCase"
);

export namespace GetWorkflowSettingsUseCase {
    export type Interface = IGetWorkflowSettingsUseCase;
    export type Input = GetWorkflowSettingsInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<WorkflowSettings, UseCaseError>>;
}
