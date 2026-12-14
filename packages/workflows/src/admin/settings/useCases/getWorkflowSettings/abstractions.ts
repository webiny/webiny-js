import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WorkflowsNotAuthorizedError } from "~/admin/domain/permissions/errors.js";
import type { WorkflowSettingsPersistenceError } from "~/admin/domain/settings/errors.js";
import type { WorkflowSettings } from "~/admin/settings/domain/types.js";

export interface IGetWorkflowSettingsErrors {
    notAuthorized: WorkflowsNotAuthorizedError;
    persistence: WorkflowSettingsPersistenceError;
    domain: DomainError;
}

type UseCaseError = IGetWorkflowSettingsErrors[keyof IGetWorkflowSettingsErrors];

/*
 * Reads the tenant's workflow settings, always with the expired entries (R317, R351): a save
 * replaces the whole record, so an entry the page never loaded would be deleted by the next save.
 * A failure is the failed `Result`: the API's error as a `DomainError` with its code and data.
 */
export interface IGetWorkflowSettingsUseCase {
    execute(): Promise<Result<WorkflowSettings, UseCaseError>>;
}

export const GetWorkflowSettingsUseCase = createAbstraction<IGetWorkflowSettingsUseCase>(
    "Workflows/GetWorkflowSettingsUseCase"
);

export namespace GetWorkflowSettingsUseCase {
    export type Interface = IGetWorkflowSettingsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<WorkflowSettings, UseCaseError>>;
}
