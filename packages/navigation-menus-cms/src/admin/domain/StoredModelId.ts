export class StoredModelId {
    private constructor(private readonly modelId: string) {}

    static from(data: Record<string, unknown>): StoredModelId {
        const modelId = typeof data.modelId === "string" ? data.modelId : "";
        return new StoredModelId(modelId);
    }

    toString(): string {
        return this.modelId;
    }

    toValue(): string | null {
        return this.modelId || null;
    }
}
