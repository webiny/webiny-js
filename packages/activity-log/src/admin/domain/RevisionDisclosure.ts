/** The part of a revision group this decision reads. */
export interface DisclosableRevision {
    revision: string;
    isCurrent: boolean;
}

/**
 * Which revisions are open.
 *
 * Before the reader touches anything only the revision they opened the entry on is open: a long
 * history is mostly history they didn't come for. Two exceptions, both the rule "never show a panel
 * that is only headers":
 *
 * - A filtered timeline opens everything. Collapsing on top of a filter would hide what matched.
 * - With no current revision among the groups (the form is still loading, or the revision is gone)
 *   the newest opens.
 *
 * `overrides` holds only what the reader clicked. Anything else falls back to the default, so a
 * revision arriving on a refresh gets the default rather than a neighbour's state.
 */
export class RevisionDisclosure {
    private constructor(
        private readonly defaults: ReadonlySet<string>,
        private readonly overrides: Readonly<Record<string, boolean>>
    ) {}

    static of(
        groups: readonly DisclosableRevision[],
        filtersActive: boolean,
        overrides: Readonly<Record<string, boolean>> = {}
    ): RevisionDisclosure {
        const defaults = RevisionDisclosure.defaultsOf(groups, filtersActive);
        return new RevisionDisclosure(defaults, overrides);
    }

    isOpen(revision: string): boolean {
        return this.overrides[revision] ?? this.defaults.has(revision);
    }

    /** The overrides after the reader clicks a revision's band. */
    toggled(revision: string): Record<string, boolean> {
        const open = this.isOpen(revision);
        return { ...this.overrides, [revision]: !open };
    }

    private static defaultsOf(
        groups: readonly DisclosableRevision[],
        filtersActive: boolean
    ): Set<string> {
        if (filtersActive) {
            return new Set(groups.map(group => group.revision));
        }

        const current = groups.filter(group => group.isCurrent);

        if (current.length > 0) {
            return new Set(current.map(group => group.revision));
        }

        const newest = groups.slice(0, 1);
        return new Set(newest.map(group => group.revision));
    }
}
