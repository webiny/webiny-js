/* Two models can have entries with the same id, so an entry's place is its model and its id. */
export class EntryCursor {
    private constructor(
        public readonly modelId: string,
        public readonly entryId: string
    ) {}

    static create(modelId: string, entryId: string): EntryCursor {
        return new EntryCursor(modelId, entryId);
    }

    static parse(value: string): EntryCursor {
        const [modelId, entryId]: [string, string] = JSON.parse(value);
        return new EntryCursor(modelId, entryId);
    }

    toString(): string {
        return JSON.stringify([this.modelId, this.entryId]);
    }
}
