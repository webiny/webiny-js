import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { WorkflowSettingsUpdate } from "~/admin/settings/domain/types.js";
import { WorkflowSettingsGateway } from "~/admin/settings/gateway/abstractions.js";
import type { GetSettingsParams } from "~/admin/settings/domain/GetSettingsParams.js";
import { WorkflowSettingsDtoMapper } from "~/admin/settings/gateway/WorkflowSettingsDtoMapper.js";
import { WorkflowSettingsRepository as RepositoryAbstraction } from "./abstractions.js";

class WorkflowSettingsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private gateway: WorkflowSettingsGateway.Interface) {}

    public async getSettings(params: GetSettingsParams): RepositoryAbstraction.Return {
        try {
            const dto = await this.gateway.getSettings(params);
            return Result.ok(WorkflowSettingsDtoMapper.fromDto(dto));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }

    public async updateSettings(settings: WorkflowSettingsUpdate): RepositoryAbstraction.Return {
        try {
            const dto = await this.gateway.updateSettings(
                WorkflowSettingsDtoMapper.toDto(settings)
            );
            return Result.ok(WorkflowSettingsDtoMapper.fromDto(dto));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const WorkflowSettingsRepository = RepositoryAbstraction.createImplementation({
    implementation: WorkflowSettingsRepositoryImpl,
    dependencies: [WorkflowSettingsGateway]
});
