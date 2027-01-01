import { ScannedUpTo } from "~/index.js";
import { Scanner } from "~/index.js";
import type { FakeRecord } from "./types.js";
import type { FakeShard } from "./types.js";

/* Its cursor is the id of the last record, as a storage's key would be. A "gap" stands for no record. */
export class FakeScanner implements Scanner.Interface<FakeRecord, FakeShard> {
    public records: FakeRecord[] = [];
    public shardSize = Infinity;
    public scanned: string[] = [];

    public async listShards(): Promise<FakeShard[]> {
        const shards: FakeShard[] = [];
        const size = Math.min(this.shardSize, Math.max(this.records.length, 1));
        for (let from = 0; from < Math.max(this.records.length, 1); from += size) {
            shards.push({ from, to: Math.min(from + size, this.records.length) });
        }
        return shards;
    }

    public async *scan(shard: FakeShard, after?: string): AsyncIterable<FakeRecord | ScannedUpTo> {
        let start = shard.from;
        if (after !== undefined) {
            start = this.records.findIndex(record => record.id === after) + 1;
        }
        for (const record of this.records.slice(start, shard.to)) {
            this.scanned.push(record.id);
            yield record.type === "gap" ? ScannedUpTo.create(record.id) : record;
        }
    }

    public cursorAfter(record: FakeRecord): string {
        return record.id;
    }

    public describe(record: FakeRecord): Scanner.RecordInfo {
        return { type: record.type, id: record.id };
    }
}

export const FakeScannerImplementation = Scanner.createImplementation({
    implementation: FakeScanner,
    dependencies: []
});
