import type { TransferredRecordLog } from "~/index.js";

export class RecordingTransferredLog implements TransferredRecordLog.Interface {
    public readonly entries: { record: unknown; pipelineName: string }[] = [];
    public readonly flushedSegments: number[] = [];

    public add(record: unknown, pipelineName: string): void {
        this.entries.push({ record, pipelineName });
    }

    public flush(segment: number): void {
        this.flushedSegments.push(segment);
    }
}
