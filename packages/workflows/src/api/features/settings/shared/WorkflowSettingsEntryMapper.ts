import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { WorkflowExclusion, WorkflowSettings } from "~/api/domain/settings/types.js";

export interface WorkflowSettingsEntryExclusion {
    userId: string;
    reason: string | null;
    endsOn: string | Date | null;
}

export interface WorkflowSettingsEntryValues {
    exclusions: WorkflowSettingsEntryExclusion[] | null;
}

export class WorkflowSettingsEntryMapper {
    public static toValues(settings: WorkflowSettings): WorkflowSettingsEntryValues {
        return {
            exclusions: settings.exclusions.map(exclusion => ({
                userId: exclusion.userId,
                reason: exclusion.reason ?? null,
                endsOn: exclusion.endsOn ?? null
            }))
        };
    }

    public static fromEntry(entry: CmsEntry<WorkflowSettingsEntryValues>): WorkflowSettings {
        return {
            exclusions: (entry.values.exclusions ?? []).map(exclusion =>
                WorkflowSettingsEntryMapper.exclusionFromEntry(exclusion)
            )
        };
    }

    private static exclusionFromEntry(value: WorkflowSettingsEntryExclusion): WorkflowExclusion {
        const endsOn = WorkflowSettingsEntryMapper.toIsoString(value.endsOn);
        return {
            userId: value.userId,
            ...(value.reason ? { reason: value.reason } : {}),
            ...(endsOn ? { endsOn } : {})
        };
    }

    // CMS returns `datetime` values as `Date` when read from storage and as strings on write.
    private static toIsoString(value: unknown): string | null {
        if (value instanceof Date) {
            return value.toISOString();
        }
        if (typeof value === "string" && value.length > 0) {
            return value;
        }
        return null;
    }
}
