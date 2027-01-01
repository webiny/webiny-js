import { createAbstraction } from "@webiny/feature/api";
import type { ScannedUpTo } from "~/domain/pipeline/ScannedUpTo.js";

interface IRecordInfo {
    type: string;
    id: string;
}

export interface IScanner<TRecord = unknown, TShard = unknown> {
    /*
     * A continued run finds its shard by position, so every call must return the same shards in the
     * same order, or records are skipped.
     */
    listShards(): Promise<TShard[]>;
    /*
     * With `after`, a cursor from `cursorAfter`, it yields only the records that come after that one.
     * The order must be the same on every scan, or a continued run skips records. `after` can also be
     * the cursor of a `ScannedUpTo`, for a scanner that yields them.
     */
    scan(shard: TShard, after?: string): AsyncIterable<TRecord | ScannedUpTo>;
    /* Needed only by runs that save their place. */
    cursorAfter?(record: TRecord): string;
    /* How much memory a record takes, in bytes. Needed only by runs with a `maxBatchBytes`. */
    sizeOf?(record: TRecord): number;
    /* What the reports of unmatched records say. `type` is counted, so it must not be unique. */
    describe?(record: TRecord): IRecordInfo;
}

export const Scanner = createAbstraction<IScanner>("DataPipeline/Scanner");

export namespace Scanner {
    export type Interface<TRecord = unknown, TShard = unknown> = IScanner<TRecord, TShard>;
    export type RecordInfo = IRecordInfo;
}
