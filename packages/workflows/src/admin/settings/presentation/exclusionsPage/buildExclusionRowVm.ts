import type { WorkflowExclusion } from "~/admin/settings/domain/types.js";
import { formatUntilLabel } from "~/admin/settings/model/time/formatUntilLabel.js";
import { formatUntilTitle } from "~/admin/settings/model/time/formatUntilTitle.js";
import { ExclusionPeriod } from "~/shared/settings/ExclusionPeriod.js";
import type { ExclusionRowVm } from "./abstractions.js";
import type { SettingsUserName } from "~/admin/settings/presentation/userNames/SettingsUserName.js";
import { buildSettingsUserVm } from "~/admin/settings/presentation/userNames/buildSettingsUserVm.js";

const NO_REASON = "No reason given";

/*
 * One table row (R323): the shared user part, the reason or
 * `No reason given`, the until label and hover in the viewer's zone, the status at `now`, and the
 * accessible names of the row actions.
 */
export const buildExclusionRowVm = (
    exclusion: WorkflowExclusion,
    name: SettingsUserName,
    now: number,
    timeZone: string
): ExclusionRowVm => {
    const active = ExclusionPeriod.from(exclusion.endsOn).isActiveAt(now);
    let reason = NO_REASON;
    let reasonMuted = true;
    if (exclusion.reason !== null && exclusion.reason !== "") {
        reason = exclusion.reason;
        reasonMuted = false;
    }

    const untilLabel = formatUntilLabel(exclusion.endsOn, timeZone);
    const untilTitle = formatUntilTitle(exclusion.endsOn, timeZone);

    return {
        ...buildSettingsUserVm(exclusion.userId, name),
        reason,
        reasonMuted,
        untilLabel,
        untilTitle,
        status: active ? "active" : "expired",
        statusLabel: active ? "Active" : "Expired",
        editLabel: `Edit exclusion for ${name.label}`,
        removeLabel: `Remove exclusion for ${name.label}`
    };
};
