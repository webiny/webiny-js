import type { DroppedRecordLog } from "~/index.js";
import type { RecordDisposition } from "~/index.js";

interface DroppedEntry {
    record: unknown;
    disposition: RecordDisposition.Blackholed | RecordDisposition.Unmatched;
}

export class RecordingDroppedLog implements DroppedRecordLog.Interface {
    public readonly entries: DroppedEntry[] = [];
    public readonly flushedSegments: number[] = [];

    public add(record: unknown, disposition: DroppedEntry["disposition"]): void {
        this.entries.push({ record, disposition });
    }

    public async flush(segment: number): Promise<void> {
        this.flushedSegments.push(segment);
    }
}
