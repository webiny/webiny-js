/** The `entryId` a node stores in `data`; `null` when it stores none. */
export class StoredEntryId {
    private constructor(private readonly entryId: string | null) {}

    static from(data: Record<string, unknown>): StoredEntryId {
        const entryId =
            typeof data.entryId === "string" && data.entryId !== "" ? data.entryId : null;
        return new StoredEntryId(entryId);
    }

    toValue(): string | null {
        return this.entryId;
    }
}
