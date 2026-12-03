import type { WorkflowExclusion } from "~/settings/domain/types.js";
import { formatUntilLabel } from "~/settings/model/time/formatUntilLabel.js";
import { formatUntilTitle } from "~/settings/model/time/formatUntilTitle.js";
import { isExclusionActive } from "~/settings/model/time/isExclusionActive.js";
import type { ExclusionRowVm } from "./abstractions.js";
import type { SettingsUserName } from "~/settings/presentation/userNames/SettingsUserName.js";
import { buildSettingsUserVm } from "~/settings/presentation/userNames/buildSettingsUserVm.js";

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
    const active = isExclusionActive(exclusion, now);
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
