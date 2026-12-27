type Predicate<TRecord> = (record: TRecord) => boolean | Promise<boolean>;

export class Filter<TRecord> {
    private constructor(private readonly predicate: Predicate<TRecord>) {}

    public static create<TRecord>(predicate: Predicate<TRecord>): Filter<TRecord> {
        return new Filter(predicate);
    }

    public check(record: TRecord): boolean | Promise<boolean> {
        return this.predicate(record);
    }
}
