import { FilterOptions } from "./FilterOptions.js";
import { RevisionDisclosure } from "./RevisionDisclosure.js";
import { RevisionStatuses } from "./RevisionStatuses.js";
import { TimelineFilters } from "./TimelineFilters.js";
import { TimelineGroup } from "./TimelineGroup.js";
import { TimelineHeadline } from "./TimelineHeadline.js";
import type { TimelineRecord } from "./TimelineRecord.js";
import { TimelineState } from "./TimelineState.js";

export interface TimelineParams {
    /** The records on screen, already stripped of fields the reader may not see. */
    records: readonly TimelineRecord[];
    filters?: TimelineFilters;
    hasMore: boolean;
    statuses?: RevisionStatuses;
    /**
     * The records to build the filter menus from, when they differ from the ones on screen.
     *
     * The API filters, so under a filter `records` holds only what matched, and menus built from
     * that offer exactly the value already chosen. The last unfiltered records go here instead.
     */
    catalog?: readonly TimelineRecord[];
}

/** An entry's timeline as the panel shows it: grouped, collapsed, counted and described. */
export class Timeline {
    private constructor(
        readonly state: TimelineState,
        readonly groups: readonly TimelineGroup[],
        readonly headline: TimelineHeadline,
        readonly filtersActive: boolean,
        readonly options: FilterOptions,
        readonly statuses: RevisionStatuses
    ) {}

    static build(params: TimelineParams): Timeline {
        const filters = params.filters ?? TimelineFilters.none();
        const statuses = params.statuses ?? RevisionStatuses.none();
        const filtersActive = filters.isActive();
        const groups = TimelineGroup.byRevision(params.records);
        const state = TimelineState.derive({
            records: params.records,
            filtersActive,
            hasMore: params.hasMore
        });
        const headline = TimelineHeadline.of({ groups, filtersActive, hasMore: params.hasMore });
        const catalog = params.catalog ?? params.records;
        const options = FilterOptions.from(catalog, statuses);

        return new Timeline(state, groups, headline, filtersActive, options, statuses);
    }

    /**
     * True for the revision the form shows. Told by the form, never derived from the newest
     * record: a review action can land on an older revision.
     */
    isCurrent(group: TimelineGroup): boolean {
        return this.statuses.isCurrent(group.revision.id);
    }

    statusOf(group: TimelineGroup): string | null {
        return this.statuses.statusOf(group.revision.id);
    }

    /** Which revisions are open, given the ones the reader opened or closed by hand. */
    revisionDisclosure(overrides: Readonly<Record<string, boolean>> = {}): RevisionDisclosure {
        const revisions = this.groups.map(group => ({
            revision: group.revision.id,
            isCurrent: this.isCurrent(group)
        }));

        return RevisionDisclosure.of(revisions, this.filtersActive, overrides);
    }
}
