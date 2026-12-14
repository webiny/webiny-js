import type { GetSettingsParams } from "~/admin/settings/domain/GetSettingsParams.js";
import type { WorkflowSettingsDto } from "./dto.js";
import type { WorkflowSettingsInputDto } from "./dto.js";

/*
 * The settings operations on the shared `workflows` root (R317). Every method resolves with the
 * envelope's data. It throws only `GatewayError`: for an error envelope, an envelope without data
 * (R346) and a failure of the client.
 */
export interface IWorkflowSettingsGateway {
    getSettings(params: GetSettingsParams): Promise<WorkflowSettingsDto>;
    updateSettings(data: WorkflowSettingsInputDto): Promise<WorkflowSettingsDto>;
}
