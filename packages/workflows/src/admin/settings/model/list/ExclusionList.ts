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

    // The rows of a tab, in the list's order (R322).
    static filter(list: WorkflowExclusion[], params: FilterExclusionsParams): WorkflowExclusion[] {
        const { tab, now } = params;

        return list.filter(exclusion => ExclusionList.matchesTab(exclusion, tab, now));
    }

    /*
     * The rows sorted by their name label (R322, Q66): case-insensitive, `sensitivity: "base"`; a user
     * with no label in `labels` sorts by the raw id. `Deleted user` is a label like any other; equal
     * labels sort by user id. A new list.
     */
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

    // The rows whose user's display name contains the search, ignoring case; a blank search keeps every row.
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

    /*
     * The list with `entry` in it (R318): it replaces the entry of the same user in place, else it is
     * appended. Every other entry stays the same object in the same order; the given list is not
     * changed.
     */
    static upsert(list: WorkflowExclusion[], entry: WorkflowExclusion): WorkflowExclusion[] {
        const index = list.findIndex(exclusion => exclusion.userId === entry.userId);
        if (index === -1) {
            return [...list, entry];
        }
        const next = [...list];
        next[index] = entry;
        return next;
    }

    // The list without the user's entry (R318); every other entry stays the same object in the same order.
    static remove(list: WorkflowExclusion[], userId: string): WorkflowExclusion[] {
        return list.filter(exclusion => exclusion.userId !== userId);
    }

    /*
     * The reason a save sends (R328, Q65): trimmed; `null` when nothing is left; cut to 500 characters
     * after trimming. The input's `maxLength` already stops typing past 500; the cut covers pasted or
     * loaded text.
     */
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

    /*
     * The empty state of the table (R322, design DS:241, B27): a search that matches no one in a
     * non-empty list, on any tab; an empty Expired tab; an empty Active or All tab (`Add exclusion`
     * shows there).
     */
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
