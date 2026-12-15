import type { GetSettingsParams } from "~/admin/settings/domain/GetSettingsParams.js";
import type { WorkflowSettingsDto } from "./dto.js";
import type { WorkflowSettingsInputDto } from "./dto.js";

export interface IWorkflowSettingsGateway {
    getSettings(params: GetSettingsParams): Promise<WorkflowSettingsDto>;
    updateSettings(data: WorkflowSettingsInputDto): Promise<WorkflowSettingsDto>;
}
