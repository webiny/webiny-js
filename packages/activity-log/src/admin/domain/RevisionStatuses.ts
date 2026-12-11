export interface RevisionStatusesParams {
    /** The revision the form shows. */
    currentRevision?: string | null;
    /** Its publishing status, which the form knows before the revision list arrives. */
    currentStatus?: string | null;
    /** Publishing status per revision id, from the form's own revision list. */
    statuses?: Readonly<Record<string, string>>;
}

/**
 * Each revision's publishing status, so a reader on a draft can see which revision is live.
 *
 * Never read from the activity: a revision published before recording began has no publish
 * record. It comes from the entry form, which already loaded the revision list for its selector.
 * The current revision's own status is the fallback, so its label doesn't appear a moment after
 * its rows do.
 */
export class RevisionStatuses {
    private constructor(
        readonly currentRevision: string | null,
        private readonly currentStatus: string | null,
        private readonly statuses: Readonly<Record<string, string>>
    ) {}

    static none(): RevisionStatuses {
        return new RevisionStatuses(null, null, {});
    }

    static of(params: RevisionStatusesParams): RevisionStatuses {
        return new RevisionStatuses(
            params.currentRevision ?? null,
            params.currentStatus ?? null,
            params.statuses ?? {}
        );
    }

    /** Null when it isn't known: a guess presented as a fact would be worse. */
    statusOf(revision: string): string | null {
        const known = this.statuses[revision];

        if (known) {
            return known;
        }

        if (revision === this.currentRevision) {
            return this.currentStatus;
        }

        return null;
    }

    isCurrent(revision: string): boolean {
        return revision === this.currentRevision;
    }
}
