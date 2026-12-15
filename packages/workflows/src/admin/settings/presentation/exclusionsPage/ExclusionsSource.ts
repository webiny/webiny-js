import type { SettingsUserName } from "~/admin/settings/presentation/userNames/SettingsUserName.js";
import type { WorkflowUserSummary } from "~/admin/editor/domain/types.js";
import type { WorkflowExclusion } from "~/admin/settings/domain/types.js";
import type { WorkflowSettings } from "~/admin/settings/domain/types.js";

export interface ApplySavedParams {
    settings: WorkflowSettings;
    change: "add" | "edit" | "remove";
    user: WorkflowUserSummary | null;
}

export interface ExclusionsSource {
    getExclusions(): WorkflowExclusion[];
    getTimeZone(): string;
    getUserName(userId: string): SettingsUserName;
    applySaved(params: ApplySavedParams): void;
    openRemove(userId: string): void;
    closeDialog(): void;
}
