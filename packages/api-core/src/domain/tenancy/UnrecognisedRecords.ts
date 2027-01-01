/* Plain JSON. */
export interface UnrecognisedRecordsData {
    count: number;
    /* Some of their keys. */
    examples: string[];
}

/* What a tenant has on its storage that no reader reads: how many records, and a few of their keys. */
export class UnrecognisedRecords {
    private static readonly MAX_EXAMPLES = 20;

    private constructor(
        private count: number,
        private readonly examples: string[]
    ) {}

    static none(): UnrecognisedRecords {
        return new UnrecognisedRecords(0, []);
    }

    static from({ count, examples }: UnrecognisedRecordsData): UnrecognisedRecords {
        return new UnrecognisedRecords(count, [...examples]);
    }

    add(keys: string[]): void {
        this.count += keys.length;
        const free = UnrecognisedRecords.MAX_EXAMPLES - this.examples.length;
        this.examples.push(...keys.slice(0, free));
    }

    isEmpty(): boolean {
        return this.count === 0;
    }

    countBeyondExamples(): number {
        return this.count - this.examples.length;
    }

    toData(): UnrecognisedRecordsData {
        return { count: this.count, examples: [...this.examples] };
    }
}
