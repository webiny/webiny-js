import type { CopyScope } from "./CopyScope.js";
import { DerivedTenantData } from "./abstractions.js";
import type { TenantCopyGuard } from "./abstractions.js";
import type { TenantCopier } from "./abstractions.js";
import { TenantCopyLedger } from "./abstractions.js";
import { TenantDataConflictFinder } from "./abstractions.js";
import { TenantDataWriter } from "./abstractions.js";
import type { TenantDataConflict } from "~/domain/tenancy/TenantDataConflict.js";
import type { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";
import { TenantDataKinds } from "~/domain/tenancy/TenantDataKinds.js";
import type { TenantDataRecord } from "~/domain/tenancy/TenantDataRecord.js";

/* Per question about the records a round hasn't come across, when all of them are needed. */
const KEYS_AT_ONCE = 1000;

interface CopyTargetParams {
    scope: CopyScope;
    /* Before the switch the tenant must not run on the target, and after it, it must. */
    phase: "beforeSwitch" | "afterSwitch";
    copyId: string;
    guard: TenantCopyGuard.Interface;
    beforeChange?: TenantCopier.Params["beforeChange"];
}

type CatchUpParams = Omit<TenantDataWriter.CatchUpParams, "copyId">;
type FollowUpParams = Omit<TenantDataWriter.FollowUpParams, "copyId">;

export class CopyTarget {
    /* The ids of the kinds whose records need no others. */
    private readonly independentKinds = new Set<string>();

    public constructor(private readonly params: CopyTargetParams) {}

    public get storage(): string {
        return this.params.scope.storage;
    }

    public getKinds(): Promise<TenantDataKinds> {
        return this.params.scope.run(async scope => {
            const writers = scope.resolveAll(TenantDataWriter);
            return TenantDataKinds.from(writers.map(writer => writer.kind));
        });
    }

    public getKindsWithConflictFinder(): Promise<TenantDataKinds> {
        return this.params.scope.run(async scope => {
            const finders = scope.resolveAll(TenantDataConflictFinder);
            return TenantDataKinds.from(finders.map(finder => finder.kind));
        });
    }

    public findConflicts(
        kind: TenantDataKind,
        records: TenantDataRecord[]
    ): Promise<TenantDataConflict[]> {
        return this.params.scope.run(async scope => {
            const finders = scope.resolveAll(TenantDataConflictFinder);
            const finder = finders.find(finder => finder.kind.equals(kind));
            return finder ? finder.find(records) : [];
        });
    }

    public verify(
        kind: TenantDataKind,
        params: TenantDataWriter.VerifyParams
    ): Promise<TenantDataWriter.VerifyResult> {
        return this.withWriter(kind, writer => writer.verify(params));
    }

    public listUnseen(
        kind: TenantDataKind,
        params: TenantDataWriter.UnseenParams
    ): Promise<string[]> {
        return this.withWriter(kind, writer => writer.listUnseen(params));
    }

    public async listAllUnseen(kind: TenantDataKind, round: number): Promise<string[]> {
        const keys: string[] = [];
        for (;;) {
            const after = keys.at(-1) ?? null;
            const page = await this.listUnseen(kind, { round, after, limit: KEYS_AT_ONCE });
            keys.push(...page);
            if (page.length < KEYS_AT_ONCE) {
                return keys;
            }
        }
    }

    public async findNeeded(kind: TenantDataKind, records: TenantDataRecord[]): Promise<string[]> {
        // Asked for every batch, so a kind without this doesn't enter the scope each time.
        if (this.independentKinds.has(kind.id)) {
            return [];
        }
        return this.withWriter(kind, async writer => {
            if (!writer.findNeeded) {
                this.independentKinds.add(kind.id);
                return [];
            }
            return writer.findNeeded(records);
        });
    }

    public findDependants(kind: TenantDataKind, keys: string[]): Promise<string[]> {
        return this.withWriter(kind, async writer => (await writer.findDependants?.(keys)) ?? []);
    }

    public summarise(round: number, maxConflicts: number): Promise<TenantCopyLedger.Summary> {
        return this.withLedger(ledger => ledger.summarise({ round, maxConflicts }));
    }

    public open(): ReturnType<TenantCopyLedger.Interface["open"]> {
        return this.changeLedger(ledger => ledger.open(this.params.copyId));
    }

    public close(): ReturnType<TenantCopyLedger.Interface["close"]> {
        return this.changeLedger(ledger => ledger.close(this.params.copyId));
    }

    public startRound(): Promise<number> {
        return this.changeLedger(ledger => ledger.startRound(this.params.copyId));
    }

    public clear(kind: TenantDataKind): Promise<TenantDataWriter.ClearResult> {
        return this.change(kind, writer => writer.clear());
    }

    public write(kind: TenantDataKind, records: TenantDataRecord[]): Promise<void> {
        const { copyId } = this.params;
        return this.change(kind, writer => writer.write({ copyId, records }));
    }

    public catchUp(kind: TenantDataKind, params: CatchUpParams): Promise<void> {
        const { copyId } = this.params;
        return this.change(kind, writer => writer.catchUp({ ...params, copyId }));
    }

    /* Answers where to go on, or `null` when everything that depends on the kind is up to date. */
    public followUp(kind: TenantDataKind, params: FollowUpParams): Promise<string | null> {
        const { copyId } = this.params;
        return this.change(kind, async writer => {
            const result = await writer.followUp?.({ ...params, copyId });
            return result?.next ?? null;
        });
    }

    public async rebuildDerivedFrom(kind: TenantDataKind): Promise<void> {
        await this.assertCanChange();
        await this.params.scope.run(async scope => {
            const derived = scope.resolveAll(DerivedTenantData);
            for (const data of derived.filter(data => data.from.equals(kind))) {
                await data.rebuild();
            }
        });
    }

    /* Throws the guard's error: only a throw ends a move before it changes anything. */
    public async assertAllowed(): Promise<void> {
        const { guard, phase, scope } = this.params;
        const result =
            phase === "beforeSwitch"
                ? await guard.assertNotInUse(scope.tenantId, scope.storage)
                : await guard.assertInUse(scope.tenantId, scope.storage);
        if (result.isFail()) {
            throw result.error;
        }
    }

    /* The guard last: nothing may come between it and the change. */
    private async assertCanChange(): Promise<void> {
        await this.params.beforeChange?.();
        await this.assertAllowed();
    }

    private async change<T>(
        kind: TenantDataKind,
        cb: (writer: TenantDataWriter.Interface) => Promise<T>
    ): Promise<T> {
        await this.assertCanChange();
        return this.withWriter(kind, cb);
    }

    private async changeLedger<T>(
        cb: (ledger: TenantCopyLedger.Interface) => Promise<T>
    ): Promise<T> {
        await this.assertCanChange();
        return this.withLedger(cb);
    }

    private withWriter<T>(
        kind: TenantDataKind,
        cb: (writer: TenantDataWriter.Interface) => Promise<T>
    ): Promise<T> {
        return this.params.scope.run(async scope => {
            const writers = scope.resolveAll(TenantDataWriter);
            return cb(writers.find(writer => writer.kind.equals(kind))!);
        });
    }

    private withLedger<T>(cb: (ledger: TenantCopyLedger.Interface) => Promise<T>): Promise<T> {
        return this.params.scope.run(scope => cb(scope.resolve(TenantCopyLedger)));
    }
}
