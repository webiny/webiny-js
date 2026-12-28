import type { CopyScope } from "./CopyScope.js";
import { DerivedTenantData } from "./abstractions.js";
import type { TenantCopyGuard } from "./abstractions.js";
import type { TenantCopier } from "./abstractions.js";
import { TenantDataConflictFinder } from "./abstractions.js";
import { TenantDataWriter } from "./abstractions.js";
import type { TenantDataConflict } from "~/domain/tenancy/TenantDataConflict.js";
import type { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";
import { TenantDataKinds } from "~/domain/tenancy/TenantDataKinds.js";

export class CopyTarget {
    public constructor(
        private readonly scope: CopyScope,
        private readonly guard: TenantCopyGuard.Interface,
        private readonly beforeChange?: TenantCopier.Params["beforeChange"]
    ) {}

    public get storage(): string {
        return this.scope.storage;
    }

    public getKinds(): Promise<TenantDataKinds> {
        return this.scope.run(async scope => {
            const writers = scope.resolveAll(TenantDataWriter);
            return TenantDataKinds.from(writers.map(writer => writer.kind));
        });
    }

    public getKindsWithConflictFinder(): Promise<TenantDataKinds> {
        return this.scope.run(async scope => {
            const finders = scope.resolveAll(TenantDataConflictFinder);
            return TenantDataKinds.from(finders.map(finder => finder.kind));
        });
    }

    public findConflicts(
        kind: TenantDataKind,
        records: TenantDataWriter.Record[]
    ): Promise<TenantDataConflict[]> {
        return this.scope.run(async scope => {
            const finders = scope.resolveAll(TenantDataConflictFinder);
            const finder = finders.find(finder => finder.kind.equals(kind));
            return finder ? finder.find(records) : [];
        });
    }

    public count(
        kind: TenantDataKind,
        params: TenantDataWriter.CountParams
    ): Promise<TenantDataWriter.CountResult> {
        return this.scope.run(async scope => {
            const writers = scope.resolveAll(TenantDataWriter);
            return writers.find(writer => writer.kind.equals(kind))!.count(params);
        });
    }

    public clear(kind: TenantDataKind): Promise<TenantDataWriter.ClearResult> {
        return this.change(kind, writer => writer.clear());
    }

    public write(kind: TenantDataKind, records: TenantDataWriter.Record[]): Promise<void> {
        return this.change(kind, writer => writer.write(records));
    }

    public async rebuildDerivedFrom(kind: TenantDataKind): Promise<void> {
        await this.assertCanChange();
        await this.scope.run(async scope => {
            const derived = scope.resolveAll(DerivedTenantData);
            for (const data of derived.filter(data => data.from.equals(kind))) {
                await data.rebuild();
            }
        });
    }

    /* Throws the guard's error: only a throw ends a copy before it changes anything. */
    public async assertNotInUse(): Promise<void> {
        const result = await this.guard.assertNotInUse(this.scope.tenantId, this.scope.storage);
        if (result.isFail()) {
            throw result.error;
        }
    }

    /* The guard last: nothing may come between it and the change. */
    private async assertCanChange(): Promise<void> {
        await this.beforeChange?.();
        await this.assertNotInUse();
    }

    private async change<T>(
        kind: TenantDataKind,
        cb: (writer: TenantDataWriter.Interface) => Promise<T>
    ): Promise<T> {
        await this.assertCanChange();
        return this.scope.run(async scope => {
            const writers = scope.resolveAll(TenantDataWriter);
            return cb(writers.find(writer => writer.kind.equals(kind))!);
        });
    }
}
