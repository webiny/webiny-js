/**
 * The revision and person a reader narrowed the timeline to. The API does the filtering.
 *
 * An empty string is no filter: it is what a cleared select produces.
 */
export class TimelineFilters {
    private constructor(
        readonly revision: string | null,
        readonly actorId: string | null
    ) {}

    static none(): TimelineFilters {
        return new TimelineFilters(null, null);
    }

    static of(params: { revision?: string | null; actorId?: string | null }): TimelineFilters {
        const revision = params.revision || null;
        const actorId = params.actorId || null;
        return new TimelineFilters(revision, actorId);
    }

    withRevision(revision: string | null): TimelineFilters {
        return TimelineFilters.of({ revision, actorId: this.actorId });
    }

    withActor(actorId: string | null): TimelineFilters {
        return TimelineFilters.of({ revision: this.revision, actorId });
    }

    isActive(): boolean {
        return this.revision !== null || this.actorId !== null;
    }

    /** How many filters are applied, for the count on the filter button. */
    count(): number {
        let count = 0;

        if (this.revision !== null) {
            count++;
        }
        if (this.actorId !== null) {
            count++;
        }

        return count;
    }

    equals(other: TimelineFilters): boolean {
        return this.revision === other.revision && this.actorId === other.actorId;
    }
}
