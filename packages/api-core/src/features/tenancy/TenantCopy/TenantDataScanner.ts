import { ScannedUpTo } from "@webiny/data-pipeline";
import type { Scanner } from "@webiny/data-pipeline";
import type { CopySource } from "./CopySource.js";
import type { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";
import type { TenantDataPageSize } from "~/domain/tenancy/TenantDataPageSize.js";
import type { TenantDataRecord } from "~/domain/tenancy/TenantDataRecord.js";

export class TenantDataScanner implements Scanner.Interface<TenantDataRecord, string> {
    public constructor(
        private readonly kind: TenantDataKind,
        private readonly source: CopySource,
        private readonly pageSize: TenantDataPageSize
    ) {}

    public async listShards(): Promise<string[]> {
        return [this.kind.id];
    }

    public async *scan(
        _shard: string,
        after?: string
    ): AsyncIterable<TenantDataRecord | ScannedUpTo> {
        let next = after ?? null;
        do {
            const page = await this.source.read(this.kind, {
                after: next,
                now: new Date(),
                ...this.pageSize
            });
            yield* page.records;
            next = page.next;
            // A storage can read a lot before it finds the tenant's next record.
            if (page.records.length === 0 && next !== null) {
                yield ScannedUpTo.create(next);
            }
        } while (next !== null);
    }

    public cursorAfter(record: TenantDataRecord): string {
        return record.cursor;
    }

    public sizeOf(record: TenantDataRecord): number {
        return record.bytes;
    }

    public describe(record: TenantDataRecord): Scanner.RecordInfo {
        return { type: record.type, id: record.cursor };
    }
}
