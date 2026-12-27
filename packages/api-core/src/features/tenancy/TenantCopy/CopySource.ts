import type { CopyScope } from "./CopyScope.js";
import { TenantDataReader } from "./abstractions.js";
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

    public read(
        kind: TenantDataKind,
        params: TenantDataReader.Params
    ): Promise<TenantDataReader.Page> {
        return this.scope.run(async scope => {
            const readers = scope.resolveAll(TenantDataReader);
            return readers.find(reader => reader.kind.equals(kind))!.read(params);
        });
    }
}
