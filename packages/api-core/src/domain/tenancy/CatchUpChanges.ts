interface ChangeCounts {
    added: number;
    changed: number;
    deleted: number;
}

/* What a round changed, by the id of the kind. Plain JSON. */
export type CatchUpChangesData = Record<string, ChangeCounts & { conflicts: number }>;

export interface ChangedKind extends ChangeCounts {
    /* The kind's id. */
    kind: string;
}

/* What a round carried over. A conflict isn't a change: some are found again by every round. */
export class CatchUpChanges {
    private constructor(private readonly data: CatchUpChangesData) {}

    static from(data: CatchUpChangesData): CatchUpChanges {
        return new CatchUpChanges(data);
    }

    isEmpty(): boolean {
        return this.listChangedKinds().length === 0;
    }

    /* Without the kinds that had nothing but conflicts. */
    listChangedKinds(): ChangedKind[] {
        return Object.entries(this.data)
            .map(([kind, { added, changed, deleted }]) => ({ kind, added, changed, deleted }))
            .filter(({ added, changed, deleted }) => added + changed + deleted > 0);
    }
}
