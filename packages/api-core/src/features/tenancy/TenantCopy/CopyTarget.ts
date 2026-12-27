import type { CopyScope } from "./CopyScope.js";
import { DerivedTenantData } from "./abstractions.js";
import type { TenantCopyGuard } from "./abstractions.js";
import { TenantDataWriter } from "./abstractions.js";
import type { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";
import { TenantDataKinds } from "~/domain/tenancy/TenantDataKinds.js";

export class CopyTarget {
    public constructor(
        private readonly scope: CopyScope,
        private readonly guard: TenantCopyGuard.Interface
    ) {}

    public getKinds(): Promise<TenantDataKinds> {
        return this.scope.run(async scope => {
            const writers = scope.resolveAll(TenantDataWriter);
            return TenantDataKinds.from(writers.map(writer => writer.kind));
        });
    }

    public clear(kind: TenantDataKind): Promise<TenantDataWriter.ClearResult> {
        return this.change(kind, writer => writer.clear());
    }

    public write(kind: TenantDataKind, records: TenantDataWriter.Record[]): Promise<void> {
        return this.change(kind, writer => writer.write(records));
    }

    public async rebuildDerivedFrom(kind: TenantDataKind): Promise<void> {
        await this.assertNotInUse();
        await this.scope.run(async scope => {
            const derived = scope.resolveAll(DerivedTenantData);
            for (const data of derived.filter(data => data.from.equals(kind))) {
                await data.rebuild();
            }
        });
    }

    private async change<T>(
        kind: TenantDataKind,
        cb: (writer: TenantDataWriter.Interface) => Promise<T>
    ): Promise<T> {
        await this.assertNotInUse();
        return this.scope.run(async scope => {
            const writers = scope.resolveAll(TenantDataWriter);
            return cb(writers.find(writer => writer.kind.equals(kind))!);
        });
    }

    /* Throws the guard's error: only a throw ends a pipeline run before it changes anything. */
    private async assertNotInUse(): Promise<void> {
        const result = await this.guard.assertNotInUse(this.scope.tenantId, this.scope.storage);
        if (result.isFail()) {
            throw result.error;
        }
    }
}
