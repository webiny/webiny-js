import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { WorkflowSettings } from "../types.js";
import type { WorkflowSettingsPersistenceError } from "../errors.js";

export interface IWorkflowSettingsRepository {
    get(): Promise<Result<WorkflowSettings, WorkflowSettingsPersistenceError>>;
    save(
        settings: WorkflowSettings
    ): Promise<Result<WorkflowSettings, WorkflowSettingsPersistenceError>>;
}

export const WorkflowSettingsRepository = createAbstraction<IWorkflowSettingsRepository>(
    "WorkflowSettingsRepository"
);

export namespace WorkflowSettingsRepository {
    export type Interface = IWorkflowSettingsRepository;
}
