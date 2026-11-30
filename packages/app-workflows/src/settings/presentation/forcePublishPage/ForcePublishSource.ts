import type { WorkflowUserSummary } from "~/editor/domain/types.js";
import type { WorkflowPublishingOverride } from "~/settings/domain/types.js";
import type { WorkflowSettings } from "~/settings/domain/types.js";
import type { IForcePublishApp } from "~/settings/apps/abstractions.js";
import type { ExclusionUserName } from "~/settings/presentation/exclusionsPage/ExclusionsSource.js";

// What a dialog hands back after a successful save.
export interface ForcePublishSavedParams {
    // The record the server returned; its list becomes the last-loaded list.
    settings: WorkflowSettings;
    // The user picked in the Add dialog, so its name is known without a lookup; null otherwise.
    user: WorkflowUserSummary | null;
}

/*
 * What the dialog presenters read from and write to the page: the last-loaded list (a dialog
 * builds its whole-list payload from it), the registered apps, the user names, and the writes after
 * a save. The page presenter implements it.
 */
export interface ForcePublishSource {
    getOverrides(): WorkflowPublishingOverride[];
    getApps(): IForcePublishApp[];
    getUserName(userId: string): ExclusionUserName;
    applySaved(params: ForcePublishSavedParams): void;
    // Replaces the open dialog with the Remove dialog of that row.
    openRemove(userId: string, app: string): void;
    closeDialog(): void;
}
