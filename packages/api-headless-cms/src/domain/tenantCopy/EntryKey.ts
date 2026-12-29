/*
 * Which entry it is, for a copy. Two models can have entries with the same id, so it takes both. A
 * model's id has no slash.
 */
export class EntryKey {
    private constructor(
        public readonly modelId: string,
        public readonly entryId: string
    ) {}

    static create(modelId: string, entryId: string): EntryKey {
        return new EntryKey(modelId, entryId);
    }

    static parse(value: string): EntryKey {
        const end = value.indexOf("/");
        return new EntryKey(value.slice(0, end), value.slice(end + 1));
    }

    toString(): string {
        return `${this.modelId}/${this.entryId}`;
    }
}
