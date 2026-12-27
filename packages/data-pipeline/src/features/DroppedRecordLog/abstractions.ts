import { createAbstraction } from "@webiny/feature/api";
import type { RecordDisposition } from "~/domain/pipeline/RecordDisposition.js";

export interface IDroppedRecordLog {
    add(
        record: unknown,
        disposition: RecordDisposition.Blackholed | RecordDisposition.Unmatched
    ): void;
    /* Runs after every batch, before the run's place is saved. */
    flush(segment: number): void | Promise<void>;
}

export const DroppedRecordLog = createAbstraction<IDroppedRecordLog>(
    "DataPipeline/DroppedRecordLog"
);

export namespace DroppedRecordLog {
    export type Interface = IDroppedRecordLog;
}
