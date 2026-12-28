import type { TenantSettings } from "~/types/tenancy.js";
import { RootTenantId } from "./RootTenantId.js";

/**
 * The id of a storage a tenant's scope runs on. An id says nothing about which storage is the
 * default one: ask `TenantStorages`.
 */
export class TenantStorageId {
    /**
     * The id of a main storage (`<Infra.Core.DynamoDb />`, `<Infra.Core.Postgres />`, ...), which
     * has no id of its own.
     */
    static readonly MAIN = "default";

    private constructor(private readonly value: string) {}

    static from(value: string): TenantStorageId {
        const id = TenantStorageId.parse(value);
        if (!id) {
            throw new Error("A storage's id can't be empty.");
        }
        return id;
    }

    /** The storage declared with this id, or the main storage, which is declared without one. */
    static orMain(declaredId: string | undefined): TenantStorageId {
        return TenantStorageId.from(declaredId ?? TenantStorageId.MAIN);
    }

    /**
     * The storage a tenant's stored record names. A record that names none is from before it was
     * recorded, when there were main storages only, so it is on the main storage.
     */
    static fromStored(value: unknown): TenantStorageId {
        return TenantStorageId.parse(value) ?? new TenantStorageId(TenantStorageId.MAIN);
    }

    /** The storage a value names, or `null` when it names none (not a string, or empty). */
    static parse(value: unknown): TenantStorageId | null {
        return typeof value === "string" && value.length > 0 ? new TenantStorageId(value) : null;
    }

    /* The settings of a tenant's record, naming a storage: the one they already name, else this one. */
    recordIn(settings: TenantSettings | null | undefined): TenantSettings {
        if (settings && TenantStorageId.parse(settings.storage)) {
            return settings;
        }
        return { ...settings, storage: this.value };
    }

    /* The settings of a record whose tenant's data is on this storage now, whatever they named before. */
    replaceIn(settings: TenantSettings | null | undefined): TenantSettings {
        return { ...settings, storage: this.value };
    }

    /*
     * The settings a new tenant's record gets when this is the default storage. Root is always on
     * it, any other tenant is on the storage its settings name, else on this one.
     */
    recordForNew(tenant: { id: string; settings?: TenantSettings }): TenantSettings {
        if (RootTenantId.isRoot(tenant.id)) {
            return { ...tenant.settings, storage: this.value };
        }
        return { ...this.recordIn(tenant.settings) };
    }

    equals(other: TenantStorageId): boolean {
        return this.value === other.value;
    }

    /** Whether it is a main storage's id, which says nothing about which storage is the default. */
    isMain(): boolean {
        return this.value === TenantStorageId.MAIN;
    }

    /** How a message names the storage: `the main storage`, or `storage "pg-eu"`. */
    describe(): string {
        return this.isMain() ? "the main storage" : `storage "${this.value}"`;
    }

    toString(): string {
        return this.value;
    }
}
