import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { WorkflowExclusion } from "~/domain/settings/types.js";
import type { WorkflowPublishingOverride } from "~/domain/settings/types.js";
import type { WorkflowSettings } from "~/domain/settings/types.js";
import { toIsoString } from "~/features/shared/toIsoString.js";

export interface WorkflowSettingsEntryExclusion {
    userId: string;
    reason: string | null;
    endsOn: string | Date | null;
}

export interface WorkflowSettingsEntryPublishingOverride {
    userId: string;
    app: string;
    targets: string[] | null;
}

export interface WorkflowSettingsEntryValues {
    exclusions: WorkflowSettingsEntryExclusion[] | null;
    publishingOverrides?: WorkflowSettingsEntryPublishingOverride[] | null;
}

export class WorkflowSettingsEntryMapper {
    public static toValues(settings: WorkflowSettings): WorkflowSettingsEntryValues {
        return {
            exclusions: settings.exclusions.map(exclusion => ({
                userId: exclusion.userId,
                reason: exclusion.reason ?? null,
                endsOn: exclusion.endsOn ?? null
            })),
            publishingOverrides: settings.publishingOverrides.map(override => ({
                userId: override.userId,
                app: override.app,
                targets: override.targets
            }))
        };
    }

    public static fromEntry(entry: CmsEntry<WorkflowSettingsEntryValues>): WorkflowSettings {
        return {
            exclusions: (entry.values.exclusions ?? []).map(exclusion =>
                WorkflowSettingsEntryMapper.exclusionFromEntry(exclusion)
            ),
            publishingOverrides: (entry.values.publishingOverrides ?? []).map(
                (override): WorkflowPublishingOverride => ({
                    userId: override.userId,
                    app: override.app,
                    targets: override.targets ?? []
                })
            )
        };
    }

    private static exclusionFromEntry(value: WorkflowSettingsEntryExclusion): WorkflowExclusion {
        const endsOn = toIsoString(value.endsOn);
        return {
            userId: value.userId,
            ...(value.reason ? { reason: value.reason } : {}),
            ...(endsOn ? { endsOn } : {})
        };
    }
}
