import type { CopyScope } from "./CopyScope.js";
import { TenantDataReader } from "./abstractions.js";
import { UnrecognisedRecordsFinder } from "./abstractions.js";
import { TenantDataCounts } from "~/domain/tenancy/TenantDataCounts.js";
import type { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";
import { TenantDataKinds } from "~/domain/tenancy/TenantDataKinds.js";

export class CopySource {
    public constructor(private readonly scope: CopyScope) {}

    public getKinds(): Promise<TenantDataKinds> {
        return this.scope.run(async scope => {
            const readers = scope.resolveAll(TenantDataReader);
            return TenantDataKinds.from(readers.map(reader => reader.kind));
        });
    }

    /* Counting them would read as much as the copy did. */
    public getKindsCountedByCopy(): Promise<TenantDataKinds> {
        return this.scope.run(async scope => {
            const readers = scope.resolveAll(TenantDataReader);
            const counted = readers.filter(reader => reader.isCountedByCopy);
            return TenantDataKinds.from(counted.map(reader => reader.kind));
        });
    }

    public read(
        kind: TenantDataKind,
        params: TenantDataReader.Params
    ): Promise<TenantDataReader.Page> {
        return this.withReader(kind, reader => reader.read(params));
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

    /* Reads the records to count them, if the kind's reader can't count. */
    public count(
        kind: TenantDataKind,
        params: TenantDataReader.Params
    ): Promise<TenantDataReader.CountResult> {
        const { after, limit, now } = params;
        return this.withReader(kind, async reader => {
            if (reader.count) {
                return reader.count({ after, limit, now });
            }
            const page = await reader.read(params);
            const counts = TenantDataCounts.from();
            counts.add(kind, page.records);
            return { counts: counts.toData()[kind.id], next: page.next };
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
