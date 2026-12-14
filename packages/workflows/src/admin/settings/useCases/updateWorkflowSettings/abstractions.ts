import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WorkflowsNotAuthorizedError } from "~/admin/domain/permissions/errors.js";
import type { WorkflowSettingsPersistenceError } from "~/admin/domain/settings/errors.js";
import type { WorkflowSettingsValidationError } from "~/admin/domain/settings/errors.js";
import type { WorkflowSettings } from "~/admin/settings/domain/types.js";
import type { WorkflowSettingsUpdate } from "~/admin/settings/domain/types.js";

export interface IUpdateWorkflowSettingsErrors {
    validation: WorkflowSettingsValidationError;
    notAuthorized: WorkflowsNotAuthorizedError;
    persistence: WorkflowSettingsPersistenceError;
    domain: DomainError;
}

type UseCaseError = IUpdateWorkflowSettingsErrors[keyof IUpdateWorkflowSettingsErrors];

/*
 * Replaces each list of the tenant's workflow settings the params carry (a list left out stays)
 * and returns the record as saved (D106, A108). A failure is the failed `Result`: the API's error
 * as a `DomainError` with its code and data.
 */
export interface IUpdateWorkflowSettingsUseCase {
    execute(params: WorkflowSettingsUpdate): Promise<Result<WorkflowSettings, UseCaseError>>;
}

export const UpdateWorkflowSettingsUseCase = createAbstraction<IUpdateWorkflowSettingsUseCase>(
    "Workflows/UpdateWorkflowSettingsUseCase"
);

export namespace UpdateWorkflowSettingsUseCase {
    export type Interface = IUpdateWorkflowSettingsUseCase;
    export type Params = WorkflowSettingsUpdate;
    export type Error = UseCaseError;
    export type Return = Promise<Result<WorkflowSettings, UseCaseError>>;
}
