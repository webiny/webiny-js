import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { WorkflowSettingsUpdate } from "~/settings/domain/types.js";
import { WorkflowSettingsGateway } from "~/settings/gateway/abstractions.js";
import type { GetSettingsParams } from "~/settings/domain/GetSettingsParams.js";
import { mapWorkflowSettings } from "~/settings/gateway/mapWorkflowSettings.js";
import { toWorkflowSettingsDto } from "~/settings/gateway/toWorkflowSettingsDto.js";
import { WorkflowSettingsRepository as RepositoryAbstraction } from "./abstractions.js";

/*
 * One implementation for every app: the settings live on the shared `workflows` root and the
 * gateway is bound once (R317). A save replaces each list it carries whole and the server returns
 * it as saved (D106, A108), so the saved record is mapped and returned. What the gateway throws is
 * the failed `Result`, unchanged.
 */
class WorkflowSettingsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private gateway: WorkflowSettingsGateway.Interface) {}

    public async getSettings(params: GetSettingsParams): RepositoryAbstraction.Return {
        try {
            const dto = await this.gateway.getSettings(params);
            return Result.ok(mapWorkflowSettings(dto));
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }

    public async updateSettings(settings: WorkflowSettingsUpdate): RepositoryAbstraction.Return {
        try {
            const dto = await this.gateway.updateSettings(toWorkflowSettingsDto(settings));
            return Result.ok(mapWorkflowSettings(dto));
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const WorkflowSettingsRepository = RepositoryAbstraction.createImplementation({
    implementation: WorkflowSettingsRepositoryImpl,
    dependencies: [WorkflowSettingsGateway]
});
