import type { CopyScope } from "./CopyScope.js";
import { TenantDataReader } from "./abstractions.js";
import { UnrecognisedRecordsFinder } from "./abstractions.js";
import type { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";
import { TenantDataKinds } from "~/domain/tenancy/TenantDataKinds.js";
import { TenantDataPageSize } from "~/domain/tenancy/TenantDataPageSize.js";
import type { TenantDataRecord } from "~/domain/tenancy/TenantDataRecord.js";

const LOOKED_UP_AT_ONCE = 50;

export class CopySource {
    public constructor(private readonly scope: CopyScope) {}

    public getKinds(): Promise<TenantDataKinds> {
        return this.scope.run(async scope => {
            const readers = scope.resolveAll(TenantDataReader);
            return TenantDataKinds.from(readers.map(reader => reader.kind));
        });
    }

    public read(
        kind: TenantDataKind,
        params: TenantDataReader.Params
    ): Promise<TenantDataReader.Page> {
        return this.withReader(kind, reader => reader.read(params));
    }

    /* For a kind with unique fields, whose records must be compared with each other. */
    public async readWhole(kind: TenantDataKind, now: Date): Promise<TenantDataRecord[]> {
        const { limit, maxBytes } = TenantDataPageSize.ofWholeKind();
        const records: TenantDataRecord[] = [];
        let after: string | null = null;
        do {
            const page: TenantDataReader.Page = await this.read(kind, {
                after,
                now,
                limit,
                maxBytes
            });
            records.push(...page.records);
            after = page.next;
        } while (after !== null);
        return records;
    }

    public async find(
        kind: TenantDataKind,
        keys: string[],
        now: Date
    ): Promise<TenantDataRecord[]> {
        const records: TenantDataRecord[] = [];
        for (let start = 0; start < keys.length; start += LOOKED_UP_AT_ONCE) {
            const batch = keys.slice(start, start + LOOKED_UP_AT_ONCE);
            const found = await this.withReader(kind, reader => reader.find({ keys: batch, now }));
            records.push(...found);
        }
        return records;
    }

    /* Only what the target's conflict finder needs, if the kind has a reader that can do that. */
    public readForCheck(
        kind: TenantDataKind,
        params: TenantDataReader.Params
    ): Promise<TenantDataReader.Page> {
        const { after, now } = params;
        return this.withReader(kind, async reader => {
            return reader.readForCheck ? reader.readForCheck({ after, now }) : reader.read(params);
        });
    }

    public count(
        kind: TenantDataKind,
        { after, now }: TenantDataReader.CountParams
    ): Promise<TenantDataReader.CountResult> {
        return this.withReader(kind, async reader => {
            if (reader.count) {
                return reader.count({ after, now });
            }
            const { limit, maxBytes } = TenantDataPageSize.ofWholeKind();
            const page = reader.readForCheck
                ? await reader.readForCheck({ after, now })
                : await reader.read({ after, now, limit, maxBytes });
            return { count: page.records.length, next: page.next };
        });
    }

    public findUnrecognised(after: string | null): Promise<UnrecognisedRecordsFinder.Page> {
        return this.scope.run(async scope => {
            const [finder] = scope.resolveAll(UnrecognisedRecordsFinder);
            return finder ? finder.find(after) : { keys: [], next: null };
        });
    }

    private withReader<T>(
        kind: TenantDataKind,
        cb: (reader: TenantDataReader.Interface) => Promise<T>
    ): Promise<T> {
        return this.scope.run(async scope => {
            const readers = scope.resolveAll(TenantDataReader);
            return cb(readers.find(reader => reader.kind.equals(kind))!);
        });
    }
}
