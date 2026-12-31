import type { TenantMoveRecord } from "~/shared/TenantMoveRecord.js";

type CopiedKind = TenantMoveRecord["copied"][number];

/* How much of a tenant's data a move has copied, per kind of data. */
export class CopiedData {
    private constructor(public readonly kinds: readonly CopiedKind[]) {}

    static from(kinds: readonly CopiedKind[]): CopiedData {
        return new CopiedData(kinds);
    }

    /* Nothing is counted yet. */
    isEmpty(): boolean {
        return this.kinds.length === 0;
    }

    get done(): number {
        return this.kinds.reduce((sum, kind) => sum + kind.done, 0);
    }

    /* `null` as long as it isn't known for every kind. */
    get total(): number | null {
        return this.kinds.reduce<number | null>((sum, { total }) => {
            return sum === null || total === null ? null : sum + total;
        }, 0);
    }

    /*
     * `null` when nothing says how much there is. The kinds without a total are short lists: they only
     * keep it from being complete.
     */
    get percent(): number | null {
        const counted = CopiedData.from(this.kinds.filter(kind => kind.total !== null));
        if (counted.isEmpty()) {
            return null;
        }
        const total = counted.total ?? 0;
        const percent = total === 0 ? 100 : Math.floor((counted.done / total) * 100);
        return this.total === null ? Math.min(percent, 99) : percent;
    }

    /* A kind is known by its id until it's counted. */
    labelOf(kindId: string): string {
        return this.kinds.find(({ kind }) => kind === kindId)?.label ?? kindId;
    }
}
