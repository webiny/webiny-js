import type { WorkflowExclusion } from "~/admin/settings/domain/types.js";
import { REASON_MAX_LENGTH } from "~/admin/settings/model/constants.js";
import { ExclusionPeriod } from "~/shared/settings/ExclusionPeriod.js";
import type { EmptyStateParams } from "./EmptyStateParams.js";
import type { ExclusionsEmptyVm } from "./ExclusionsEmptyVm.js";
import type { ExclusionTab } from "./ExclusionTab.js";
import type { FilterExclusionsParams } from "./FilterExclusionsParams.js";

export class ExclusionList {
    private static readonly NO_EXCLUSIONS: ExclusionsEmptyVm = {
        title: "No exclusions",
        text: "Everyone in the reviewing teams can be assigned automatically.",
        showAdd: true,
        showClearSearch: false
    };

    private static readonly NO_EXPIRED_EXCLUSIONS: ExclusionsEmptyVm = {
        title: "No expired exclusions",
        text: "Exclusions move here after their end date.",
        showAdd: false,
        showClearSearch: false
    };

    static filter(list: WorkflowExclusion[], params: FilterExclusionsParams): WorkflowExclusion[] {
        const { tab, now } = params;

        return list.filter(exclusion => ExclusionList.matchesTab(exclusion, tab, now));
    }

    static sort(
        list: WorkflowExclusion[],
        labels: ReadonlyMap<string, string>
    ): WorkflowExclusion[] {
        const sorted = [...list];

        sorted.sort((first, second) => {
            const firstLabel = labels.get(first.userId) ?? first.userId;
            const secondLabel = labels.get(second.userId) ?? second.userId;
            const byLabel = firstLabel.localeCompare(secondLabel, undefined, {
                sensitivity: "base"
            });
            if (byLabel !== 0) {
                return byLabel;
            }
            return ExclusionList.compareIds(first.userId, second.userId);
        });

        return sorted;
    }

    static search(
        list: WorkflowExclusion[],
        labels: Map<string, string>,
        search: string
    ): WorkflowExclusion[] {
        const needle = search.trim().toLowerCase();
        if (needle === "") {
            return list;
        }
        return list.filter(exclusion => {
            const label = labels.get(exclusion.userId) ?? "";
            return label.toLowerCase().includes(needle);
        });
    }

    static upsert(list: WorkflowExclusion[], entry: WorkflowExclusion): WorkflowExclusion[] {
        const index = list.findIndex(exclusion => exclusion.userId === entry.userId);
        if (index === -1) {
            return [...list, entry];
        }
        const next = [...list];
        next[index] = entry;
        return next;
    }

    static remove(list: WorkflowExclusion[], userId: string): WorkflowExclusion[] {
        return list.filter(exclusion => exclusion.userId !== userId);
    }

    static normaliseReason(reason: string): string | null {
        const trimmed = reason.trim();
        if (trimmed === "") {
            return null;
        }
        if (trimmed.length > REASON_MAX_LENGTH) {
            return trimmed.slice(0, REASON_MAX_LENGTH);
        }
        return trimmed;
    }

    static emptyState(params: EmptyStateParams): ExclusionsEmptyVm {
        const { total, tab, search } = params;

        if (total > 0 && search !== "") {
            return {
                title: `No one matches “${search}”`,
                text: null,
                showAdd: false,
                showClearSearch: true
            };
        }
        if (tab === "expired") {
            return ExclusionList.NO_EXPIRED_EXCLUSIONS;
        }
        return ExclusionList.NO_EXCLUSIONS;
    }

    private static matchesTab(
        exclusion: WorkflowExclusion,
        tab: ExclusionTab,
        now: number
    ): boolean {
        if (tab === "all") {
            return true;
        }
        const active = ExclusionPeriod.from(exclusion.endsOn).isActiveAt(now);
        if (tab === "active") {
            return active;
        }
        return !active;
    }

    private static compareIds(first: string, second: string): number {
        if (first < second) {
            return -1;
        }
        if (first > second) {
            return 1;
        }
        return 0;
    }
}
