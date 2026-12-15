/** The `modelId` a node stores in `data`; an empty string when it stores none. */
export class StoredModelId {
    private constructor(private readonly modelId: string) {}

    static from(data: Record<string, unknown>): StoredModelId {
        const modelId = typeof data.modelId === "string" ? data.modelId : "";
        return new StoredModelId(modelId);
    }

    /** The stored id, or "" when none is stored; for comparisons and string-typed view-model fields. */
    toString(): string {
        return this.modelId;
    }

    /** The stored id, or `null` when none is stored; for callers that branch on a missing model. */
    toValue(): string | null {
        return this.modelId || null;
    }
}
