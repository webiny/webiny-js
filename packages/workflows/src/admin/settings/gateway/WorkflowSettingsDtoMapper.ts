import type { WorkflowExclusion } from "~/admin/settings/domain/types.js";
import type { WorkflowSettings } from "~/admin/settings/domain/types.js";
import type { WorkflowSettingsUpdate } from "~/admin/settings/domain/types.js";
import type { WorkflowExclusionDto } from "./dto.js";
import type { WorkflowSettingsDto } from "./dto.js";
import type { WorkflowSettingsInputDto } from "./dto.js";

export class WorkflowSettingsDtoMapper {
    static fromDto(dto: WorkflowSettingsDto): WorkflowSettings {
        return {
            exclusions: dto.exclusions.map(WorkflowSettingsDtoMapper.exclusionFromDto)
        };
    }

    static toDto(settings: WorkflowSettingsUpdate): WorkflowSettingsInputDto {
        const dto: WorkflowSettingsInputDto = {};
        if (settings.exclusions !== undefined) {
            dto.exclusions = settings.exclusions.map(WorkflowSettingsDtoMapper.exclusionToDto);
        }
        return dto;
    }

    private static exclusionFromDto(dto: WorkflowExclusionDto): WorkflowExclusion {
        return {
            userId: dto.userId,
            reason: dto.reason ?? null,
            endsOn: dto.endsOn ?? null
        };
    }

    private static exclusionToDto(exclusion: WorkflowExclusion): WorkflowExclusionDto {
        return {
            userId: exclusion.userId,
            reason: exclusion.reason,
            endsOn: exclusion.endsOn
        };
    }
}
