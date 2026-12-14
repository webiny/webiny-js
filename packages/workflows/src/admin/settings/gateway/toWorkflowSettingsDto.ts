import type { WorkflowExclusion } from "~/admin/settings/domain/types.js";
import type { WorkflowSettingsUpdate } from "~/admin/settings/domain/types.js";
import type { WorkflowExclusionDto } from "./dto.js";
import type { WorkflowSettingsInputDto } from "./dto.js";

const toWorkflowExclusionDto = (exclusion: WorkflowExclusion): WorkflowExclusionDto => {
    return {
        userId: exclusion.userId,
        reason: exclusion.reason,
        endsOn: exclusion.endsOn
    };
};

/*
 * The `WorkflowsSettingsInput` of a save, in the lists' order. It carries only the fields it is
 * given, because the server keeps a field that is left out. A `null` reason or end date is sent as
 * `null`; the server turns it into an absent key (R317).
 */
export const toWorkflowSettingsDto = (
    settings: WorkflowSettingsUpdate
): WorkflowSettingsInputDto => {
    const dto: WorkflowSettingsInputDto = {};
    if (settings.exclusions !== undefined) {
        dto.exclusions = settings.exclusions.map(toWorkflowExclusionDto);
    }
    return dto;
};
