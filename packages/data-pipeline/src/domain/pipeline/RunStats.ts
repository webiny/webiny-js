import { RecordCounts } from "./RecordCounts.js";

/* Plain JSON, so a run's place can be saved with it. */
export interface RunStatsData {
    transferred: Record<string, number>;
    blackholed: Record<string, number>;
    unmatched: Record<string, number>;
}

export class RunStats {
    private constructor(
        private readonly transferred: RecordCounts,
        private readonly blackholed: RecordCounts,
        private readonly unmatched: RecordCounts
    ) {}

    public static create(data?: RunStatsData): RunStats {
        return new RunStats(
            RecordCounts.create(data?.transferred),
            RecordCounts.create(data?.blackholed),
            RecordCounts.create(data?.unmatched)
        );
    }

    public addTransferred(pipelineName: string): void {
        this.transferred.add(pipelineName);
    }

    public addBlackholed(pipelineName: string): void {
        this.blackholed.add(pipelineName);
    }

    public addUnmatched(type: string): void {
        this.unmatched.add(type);
    }

    public addAll(other: RunStats): void {
        this.transferred.addAll(other.transferred);
        this.blackholed.addAll(other.blackholed);
        this.unmatched.addAll(other.unmatched);
    }

    public toString(): string {
        const scanned = this.transferred.total() + this.blackholed.total() + this.unmatched.total();
        return [
            `scanned ${scanned}`,
            `transferred ${this.transferred}`,
            `blackholed ${this.blackholed}`,
            `unmatched ${this.unmatched}`
        ].join(", ");
    }

    public toData(): RunStatsData {
        return {
            transferred: this.transferred.toData(),
            blackholed: this.blackholed.toData(),
            unmatched: this.unmatched.toData()
        };
    }
}
