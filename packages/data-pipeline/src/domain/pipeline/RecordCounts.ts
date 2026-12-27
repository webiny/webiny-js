export class RecordCounts {
    private constructor(private readonly counts: Map<string, number>) {}

    public static create(data: Record<string, number> = {}): RecordCounts {
        const entries = Object.entries(data);
        return new RecordCounts(new Map(entries));
    }

    public add(name: string, count = 1): void {
        const current = this.counts.get(name) ?? 0;
        this.counts.set(name, current + count);
    }

    public addAll(other: RecordCounts): void {
        for (const [name, count] of other.counts) {
            this.add(name, count);
        }
    }

    public total(): number {
        let total = 0;
        for (const count of this.counts.values()) {
            total += count;
        }
        return total;
    }

    public toString(): string {
        const details = Array.from(this.counts, ([name, count]) => `${name}=${count}`);
        if (details.length === 0) {
            return "0";
        }
        return `${this.total()} (${details.join(", ")})`;
    }

    public toData(): Record<string, number> {
        return Object.fromEntries(this.counts);
    }
}
