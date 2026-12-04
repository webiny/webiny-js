import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WorkflowsNotAuthorizedError } from "~/domain/permissions/errors.js";
import type { WorkflowSettingsPersistenceError } from "~/domain/settings/errors.js";
import type { WorkflowSettingsValidationError } from "~/domain/settings/errors.js";
import type { WorkflowSettings } from "~/settings/domain/types.js";
import type { WorkflowSettingsUpdate } from "~/settings/domain/types.js";

export interface IUpdateWorkflowSettingsErrors {
    validation: WorkflowSettingsValidationError;
    notAuthorized: WorkflowsNotAuthorizedError;
    persistence: WorkflowSettingsPersistenceError;
    gateway: GatewayError;
}

type UseCaseError = IUpdateWorkflowSettingsErrors[keyof IUpdateWorkflowSettingsErrors];

/*
 * Replaces each list of the tenant's workflow settings the params carry (a list left out stays)
 * and returns the record as saved (D106, A108). A failure is the failed `Result`: the API's error
 * as a `GatewayError` with its code and data.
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
