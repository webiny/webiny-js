import type { WorkflowExclusion } from "~/admin/settings/domain/types.js";
import { isExclusionActive } from "~/admin/settings/model/time/isExclusionActive.js";
import type { ExclusionTab } from "./ExclusionTab.js";
import type { FilterExclusionsParams } from "./FilterExclusionsParams.js";

const matchesTab = (exclusion: WorkflowExclusion, tab: ExclusionTab, now: number): boolean => {
    if (tab === "all") {
        return true;
    }
    const active = isExclusionActive(exclusion, now);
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
