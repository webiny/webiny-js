import type { TenantDataKind } from "./TenantDataKind.js";

/*
 * - `changedInBoth`: it was added or changed on both storages.
 * - `deletedInSource`: it was deleted on the old storage, and changed on the new one.
 * - `deletedInTarget`: it was changed on the old storage, and deleted on the new one.
 * - `inUse`: it was deleted on the old storage, and something on the new one still needs it.
 * - `needsDeleted`: it needs a record, such as its folder or model, that was deleted on the new storage.
 * - `needsRefused`: it needs a record, such as its folder or model, that is in conflict and isn't there.
 * - `insideItself`: both storages moved folders, and together it would be in one of its own subfolders.
 * - `taken`: another record on the new storage has the value of a unique field.
 * - `missing`: it has no value for a field that the new storage needs.
 */
export type CatchUpConflictReason =
    | "changedInBoth"
    | "deletedInSource"
    | "deletedInTarget"
    | "inUse"
    | "needsDeleted"
    | "needsRefused"
    | "insideItself"
    | "taken"
    | "missing";

/* Plain JSON. */
export interface CatchUpConflictData {
    kind: string;
    key: string;
    reason: CatchUpConflictReason;
    field: string | null;
    message: string;
}

/* A conflict as the new storage remembers it. */
export type CatchUpConflictSummary = Omit<CatchUpConflictData, "message">;

interface CreateParams extends Omit<CatchUpConflictData, "kind" | "message"> {
    kind: TenantDataKind;
}

/* A change on the old storage that a move didn't carry over. The new storage keeps what it has. */
export class CatchUpConflict {
    private constructor(
        private readonly data: CatchUpConflictData,
        public readonly message: string
    ) {}

    static create({ kind, key, reason, field }: CreateParams): CatchUpConflict {
        const message = `one of the ${kind.label} ${CatchUpConflict.describe(reason, field)}: "${key}"`;
        return new CatchUpConflict({ kind: kind.id, key, reason, field, message }, message);
    }

    /* Without the ones of a kind that isn't in `kinds`: the storages no longer have it. */
    static fromSummary(
        conflicts: CatchUpConflictSummary[],
        kinds: TenantDataKind[]
    ): CatchUpConflict[] {
        return conflicts.flatMap(({ kind: id, ...conflict }) => {
            const kind = kinds.find(kind => kind.id === id);
            return kind ? [CatchUpConflict.create({ ...conflict, kind })] : [];
        });
    }

    toData(): CatchUpConflictData {
        return this.data;
    }

    private static describe(reason: CatchUpConflictReason, field: string | null): string {
        const reasons: Record<CatchUpConflictReason, string> = {
            changedInBoth: "was changed on both storages",
            deletedInSource: "was deleted on the old storage and changed on the new one",
            deletedInTarget: "was changed on the old storage and deleted on the new one",
            inUse: "was deleted on the old storage and is still used on the new one",
            needsDeleted: "needs something that was deleted on the new storage",
            needsRefused: "needs something that the new storage couldn't take",
            insideItself: "would be inside itself on the new storage",
            // Never the value: it can be a token.
            taken: `has the ${field} of another record on the new storage`,
            missing: `has no ${field}`
        };
        return reasons[reason];
    }
}
