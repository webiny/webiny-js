export interface TableKey {
    PK: string;
    SK: string;
}

interface OpenSegment {
    segment: number;
    /* The last item that was read, or `undefined` at the start of the segment. */
    startKey: TableKey | undefined;
}

type SegmentPlace = TableKey | "start" | "end";

/* Where a scan of a whole table is, in every segment it reads at the same time. */
export class TableScanPlace {
    private constructor(private readonly segments: SegmentPlace[]) {}

    static start(totalSegments: number): TableScanPlace {
        return new TableScanPlace(Array.from({ length: totalSegments }, () => "start"));
    }

    /* Reads what `toString` wrote. It has its own number of segments, so changing it later is safe. */
    static parse(value: string): TableScanPlace {
        return new TableScanPlace(JSON.parse(value) as SegmentPlace[]);
    }

    get totalSegments(): number {
        return this.segments.length;
    }

    openSegments(): OpenSegment[] {
        return this.segments.flatMap((place, segment) => {
            if (place === "end") {
                return [];
            }
            return [{ segment, startKey: place === "start" ? undefined : place }];
        });
    }

    /* `null` when nothing is left in the segment. */
    moveTo(segment: number, key: TableKey | null): TableScanPlace {
        return new TableScanPlace(this.segments.with(segment, key ?? "end"));
    }

    isAtEnd(): boolean {
        return this.segments.every(place => place === "end");
    }

    toString(): string {
        return JSON.stringify(this.segments);
    }
}
