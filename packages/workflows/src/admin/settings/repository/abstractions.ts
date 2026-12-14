import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WorkflowsNotAuthorizedError } from "~/admin/domain/permissions/errors.js";
import type { WorkflowSettings } from "~/admin/settings/domain/types.js";
import type { WorkflowSettingsUpdate } from "~/admin/settings/domain/types.js";
import type { GetSettingsParams } from "~/admin/settings/domain/GetSettingsParams.js";

export interface IWorkflowSettingsRepositoryErrors {
    notAuthorized: WorkflowsNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IWorkflowSettingsRepositoryErrors[keyof IWorkflowSettingsRepositoryErrors];

/*
 * The settings area's data (R343): it calls the settings gateway and maps DTO to domain, and, for
 * a save, domain to DTO (R351). No cache. A failure of the gateway is the failed `Result`, the gateway's error wrapped in a
 * `DomainError`.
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
