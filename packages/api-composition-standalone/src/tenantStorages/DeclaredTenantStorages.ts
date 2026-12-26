import type { TenantStorages } from "@webiny/api-core/features/tenancy/TenantStorages/index.js";

/** What the server records at start: the declared storages, without the default one. */
export interface DeclaredTenantStoragesRecord {
    storages: { id: string; retired: boolean }[];
}

type DeclaredTenantStorage = Pick<TenantStorages.Descriptor, "id" | "retired" | "isDefault">;

/** The storages a standalone server was started with: this start's, or the last one's record. */
export class DeclaredTenantStorages {
    private constructor(private readonly storages: DeclaredTenantStorage[]) {}

    /** The storages declared now, the default one included. */
    static from(storages: DeclaredTenantStorage[]): DeclaredTenantStorages {
        return new DeclaredTenantStorages(storages);
    }

    /** The storages recorded at an earlier start; none when nothing was recorded. */
    static fromRecord(
        record: DeclaredTenantStoragesRecord | null | undefined
    ): DeclaredTenantStorages {
        const storages = record?.storages ?? [];
        return new DeclaredTenantStorages(
            storages.map(({ id, retired }) => ({ id, retired, isDefault: false }))
        );
    }

    /**
     * The ids of the recorded storages that weren't retired and are declared no more. A recorded
     * storage that became the default one is still declared.
     */
    removedSince(recorded: DeclaredTenantStorages): string[] {
        const declaredIds = new Set(this.storages.map(storage => storage.id));
        return recorded.storages
            .filter(storage => !storage.retired && !declaredIds.has(storage.id))
            .map(storage => storage.id);
    }

    /** Whether both have the same record, in any order. The default storage doesn't count. */
    equals(other: DeclaredTenantStorages): boolean {
        return this.recordKey() === other.recordKey();
    }

    /**
     * What to record. The default storage is left out: the record itself is on it, so without it
     * there is nothing to compare with.
     */
    toRecord(): DeclaredTenantStoragesRecord {
        return {
            storages: this.storages
                .filter(storage => !storage.isDefault)
                .map(({ id, retired }) => ({ id, retired }))
        };
    }

    private recordKey(): string {
        const storages = this.toRecord().storages.sort((a, b) => a.id.localeCompare(b.id));
        return JSON.stringify(storages.map(storage => [storage.id, storage.retired]));
    }
}
