import type { WorkflowExclusion } from "~/admin/settings/domain/types.js";
import { UNTIL_REMOVED_LABEL } from "~/admin/settings/model/time/timeTexts.js";
import { ZonedDay } from "~/admin/settings/model/time/ZonedDay.js";
import { ExclusionPeriod } from "~/shared/settings/ExclusionPeriod.js";
import type { ExclusionRowVm } from "./abstractions.js";
import type { SettingsUserName } from "~/admin/settings/presentation/userNames/SettingsUserName.js";
import { UserNames } from "~/admin/settings/presentation/userNames/UserNames.js";

export class ExclusionRow {
    private static readonly NO_REASON = "No reason given";

    /*
     * One table row (R323): the shared user part, the reason or
     * `No reason given`, the until label and hover in the viewer's zone, the status at `now`, and the
     * accessible names of the row actions.
     */
    static toVm(
        exclusion: WorkflowExclusion,
        name: SettingsUserName,
        now: number,
        timeZone: string
    ): ExclusionRowVm {
        const active = ExclusionPeriod.from(exclusion.endsOn).isActiveAt(now);
        let reason = ExclusionRow.NO_REASON;
        let reasonMuted = true;
        if (exclusion.reason !== null && exclusion.reason !== "") {
            reason = exclusion.reason;
            reasonMuted = false;
        }

        let untilLabel = UNTIL_REMOVED_LABEL;
        let untilTitle = UNTIL_REMOVED_LABEL;
        if (exclusion.endsOn !== null) {
            const day = ZonedDay.fromInstant(exclusion.endsOn, timeZone);
            untilLabel = day.untilLabel();
            untilTitle = day.untilTitle();
        }

        return {
            ...UserNames.vm(exclusion.userId, name),
            reason,
            reasonMuted,
            untilLabel,
            untilTitle,
            status: active ? "active" : "expired",
            statusLabel: active ? "Active" : "Expired",
            editLabel: `Edit exclusion for ${name.label}`,
            removeLabel: `Remove exclusion for ${name.label}`
        };
    }
}
