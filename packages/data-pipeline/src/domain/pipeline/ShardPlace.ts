/* Plain JSON, so a run's place can be saved with it. */
export interface ShardPlaceData {
    segment: number;
    totalSegments: number;
    /* `null` at the start of the shard. */
    cursor: string | null;
}

/* Where a run is in the shards of one scan. */
export class ShardPlace {
    private constructor(
        public readonly segment: number,
        public readonly totalSegments: number,
        public readonly cursor: string | null
    ) {}

    public static start(totalSegments: number): ShardPlace {
        return new ShardPlace(0, totalSegments, null);
    }

    public static fromData(data: ShardPlaceData): ShardPlace {
        return new ShardPlace(data.segment, data.totalSegments, data.cursor);
    }

    public at(cursor: string | null): ShardPlace {
        return new ShardPlace(this.segment, this.totalSegments, cursor);
    }

    public nextShard(): ShardPlace {
        return new ShardPlace(this.segment + 1, this.totalSegments, null);
    }

    /* `false` once every shard is finished. */
    public hasShard(): boolean {
        return this.segment < this.totalSegments;
    }

    public matches(totalSegments: number): boolean {
        return this.totalSegments === totalSegments;
    }

    public toString(): string {
        return `${this.segment + 1}/${this.totalSegments}`;
    }

    public toData(): ShardPlaceData {
        return {
            segment: this.segment,
            totalSegments: this.totalSegments,
            cursor: this.cursor
        };
    }
}
