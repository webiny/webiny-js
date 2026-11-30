import type { WorkflowPublishingOverride } from "~/settings/domain/types.js";
import type { IForcePublishApp } from "~/settings/apps/abstractions.js";
import type { ExclusionUserName } from "~/settings/presentation/exclusionsPage/ExclusionsSource.js";
import { DELETED_USER_SUB_LINE } from "~/settings/presentation/exclusionsPage/exclusionUserCopy.js";
import { getUserInitials } from "~/settings/presentation/exclusionsPage/getUserInitials.js";
import type { ForcePublishRowVm } from "./abstractions.js";

/*
 * One table row: the user's label (muted with a sub line when deleted, else the team names as the
 * sub line), the app's label and its text for the targets. A row of an app nobody registers shows
 * the raw app id and the raw targets, and cannot be edited.
 */
export const buildForcePublishRowVm = (
    override: WorkflowPublishingOverride,
    name: ExclusionUserName,
    app: IForcePublishApp | undefined
): ForcePublishRowVm => {
    const deleted = name.state === "deleted";

    let subLine: string | null = null;
    if (deleted) {
        subLine = DELETED_USER_SUB_LINE;
    } else if (name.teamNames.length > 0) {
        subLine = name.teamNames.join(", ");
    }

    // Only a found user has a name to take initials from; the rest show an icon avatar.
    let initials: string | null = null;
    if (name.state === "found") {
        initials = getUserInitials(name.label);
    }

    let appLabel = override.app;
    let targetsLabel = override.targets.join(", ");
    if (app !== undefined) {
        appLabel = app.label;
        targetsLabel = app.describeTargets(override.targets);
    }

    return {
        id: `${override.userId}:${override.app}`,
        userId: override.userId,
        app: override.app,
        label: name.label,
        muted: deleted,
        initials,
        subLine,
        appLabel,
        targetsLabel,
        editable: app !== undefined,
        editLabel: `Edit force publish for ${name.label}`,
        removeLabel: `Remove force publish for ${name.label}`
    };
};
