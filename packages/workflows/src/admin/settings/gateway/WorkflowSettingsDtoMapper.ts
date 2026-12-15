import type { WorkflowExclusion } from "~/admin/settings/domain/types.js";
import type { WorkflowSettings } from "~/admin/settings/domain/types.js";
import type { WorkflowSettingsUpdate } from "~/admin/settings/domain/types.js";
import type { WorkflowExclusionDto } from "./dto.js";
import type { WorkflowSettingsDto } from "./dto.js";
import type { WorkflowSettingsInputDto } from "./dto.js";

export class WorkflowSettingsDtoMapper {
    // The settings record as the server returned it, in its order; absent and `null` values are `null` (R317).
    static fromDto(dto: WorkflowSettingsDto): WorkflowSettings {
        return {
            exclusions: dto.exclusions.map(WorkflowSettingsDtoMapper.exclusionFromDto)
        };
    }

    /*
     * The `WorkflowsSettingsInput` of a save, in the lists' order. It carries only the fields it is
     * given, because the server keeps a field that is left out. A `null` reason or end date is sent as
     * `null`; the server turns it into an absent key (R317).
     */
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
