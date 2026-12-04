import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WorkflowsNotAuthorizedError } from "~/domain/permissions/errors.js";
import type { WorkflowSettings } from "~/settings/domain/types.js";
import type { WorkflowSettingsUpdate } from "~/settings/domain/types.js";
import type { GetSettingsParams } from "~/settings/domain/GetSettingsParams.js";

export interface IWorkflowSettingsRepositoryErrors {
    notAuthorized: WorkflowsNotAuthorizedError;
    gateway: GatewayError;
}

type RepositoryError = IWorkflowSettingsRepositoryErrors[keyof IWorkflowSettingsRepositoryErrors];

/*
 * The settings area's data (R343): it calls the settings gateway and maps DTO to domain, and, for
 * a save, domain to DTO (R351). No cache. A failure of the gateway is the failed `Result`, its
 * `GatewayError` unchanged.
 */
export interface IWorkflowSettingsRepository {
    getSettings(params: GetSettingsParams): Promise<Result<WorkflowSettings, RepositoryError>>;
    updateSettings(
        settings: WorkflowSettingsUpdate
    ): Promise<Result<WorkflowSettings, RepositoryError>>;
}

export const WorkflowSettingsRepository = createAbstraction<IWorkflowSettingsRepository>(
    "Workflows/WorkflowSettingsRepository"
);

export namespace WorkflowSettingsRepository {
    export type Interface = IWorkflowSettingsRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<WorkflowSettings, RepositoryError>>;
}
