import type { WorkflowExclusion } from "~/admin/settings/domain/types.js";
import { ExclusionPeriod } from "~/shared/settings/ExclusionPeriod.js";
import type { ExclusionTab } from "./ExclusionTab.js";
import type { FilterExclusionsParams } from "./FilterExclusionsParams.js";

const matchesTab = (exclusion: WorkflowExclusion, tab: ExclusionTab, now: number): boolean => {
    if (tab === "all") {
        return true;
    }
    const active = ExclusionPeriod.from(exclusion.endsOn).isActiveAt(now);
    if (tab === "active") {
        return active;
    }
    return !active;
};

// The rows of a tab, in the list's order (R322).
export const filterExclusions = (
    list: WorkflowExclusion[],
    params: FilterExclusionsParams
): WorkflowExclusion[] => {
    const { tab, now } = params;

    return list.filter(exclusion => matchesTab(exclusion, tab, now));
};
