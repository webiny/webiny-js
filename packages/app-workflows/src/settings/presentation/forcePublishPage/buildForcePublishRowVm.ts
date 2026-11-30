import type { WorkflowPublishingOverride } from "~/settings/domain/types.js";
import type { IForcePublishApp } from "~/settings/apps/abstractions.js";
import { buildSettingsUserVm } from "~/settings/presentation/userNames/buildSettingsUserVm.js";
import type { SettingsUserName } from "~/settings/presentation/userNames/SettingsUserName.js";
import type { ForcePublishRowVm } from "./abstractions.js";

/*
 * One table row: the shared user part, the app's label and its text for the targets. A row of an
 * app nobody registers shows the raw app id and the raw targets, and cannot be edited.
 */
export const buildForcePublishRowVm = (
    override: WorkflowPublishingOverride,
    name: SettingsUserName,
    app: IForcePublishApp | undefined
): ForcePublishRowVm => {
    let appLabel = override.app;
    let targetsLabel = override.targets.join(", ");
    if (app !== undefined) {
        appLabel = app.label;
        targetsLabel = app.describeTargets(override.targets);
    }

    return {
        ...buildSettingsUserVm(override.userId, name),
        id: `${override.userId}:${override.app}`,
        app: override.app,
        appLabel,
        targetsLabel,
        editable: app !== undefined,
        editLabel: `Edit force publish for ${name.label}`,
        removeLabel: `Remove force publish for ${name.label}`
    };
};
