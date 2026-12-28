import { GracefulError } from "~/GracefulError.js";
import type { MainStorages } from "~/mainStorage/index.js";
import { MAIN_STORAGE_ID, type TenantStorageDeclaration } from "./tenantStorageDeclarations.js";

export interface DeclaredStoragesParams {
    mainStorages: MainStorages;
    tenantStorages: TenantStorageDeclaration[];
}

/** Every storage a project config declares, on any hosting type: its main one and its tenant ones. */
export class DeclaredStorages {
    /** A lowercase slug: letters, digits and single dashes between them. */
    private static readonly TENANT_STORAGE_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

    private constructor(
        private readonly mainStorages: MainStorages,
        private readonly tenantStorages: TenantStorageDeclaration[]
    ) {}

    public static from({ mainStorages, tenantStorages }: DeclaredStoragesParams): DeclaredStorages {
        return new DeclaredStorages(mainStorages, tenantStorages);
    }

    /** The tenant storage marked with `default`. `undefined`: the main storage is the default one. */
    public getDefaultTenantStorage(): TenantStorageDeclaration | undefined {
        return this.tenantStorages.find(storage => storage.isDefault);
    }

    /**
     * Every tenant storage needs an id of its own that a tenant's `settings.storage` can hold: a
     * lowercase slug, not a main storage's id, and not another storage's. Checked across all
     * `Infra.Core.TenantStorage.*` components, so a Postgres and a PGlite storage can't share one
     * either.
     */
    public assertIds(): void {
        const seen = new Map<string, string>();
        for (const { id, component } of this.tenantStorages) {
            if (id === MAIN_STORAGE_ID) {
                throw new GracefulError(
                    `${component} can't use the id "${MAIN_STORAGE_ID}": it is the id of a main storage, which is declared without one. Give the storage another id.`
                );
            }
            if (!DeclaredStorages.TENANT_STORAGE_ID.test(id)) {
                throw new GracefulError(
                    `${component} has the id "${id}", which isn't a lowercase slug. Use lowercase letters, digits and single dashes, e.g. "pg-eu".`
                );
            }
            const other = seen.get(id);
            if (other) {
                throw new GracefulError(
                    `${other} and ${component} both have the id "${id}". Each storage needs an id of its own.`
                );
            }
            seen.set(id, component);
        }
    }

    /**
     * A project has one default storage: its main storage, or the tenant storage marked with
     * `default`. Refuses a config that declares more than one, or a retired one. A config that
     * declares none is for the hosting type to refuse: which storages to add depends on it.
     */
    public assertOneDefault(): void {
        this.mainStorages.assertOne();

        const first = this.getDefaultTenantStorage();
        if (!first) {
            return;
        }
        const second = this.tenantStorages.find(storage => storage.isDefault && storage !== first);
        if (second) {
            this.refuseSecondDefault(first, second);
        }
        if (first.retired) {
            this.refuseRetiredDefault(first);
        }
        if (!this.mainStorages.isEmpty()) {
            this.refuseMainStorage(first);
        }
    }

    /**
     * The one line the CLI prints at start, so the config's storages can be read at a glance:
     * `Storages: default = SQLite (root); local-pg = PGlite "Local Postgres"`, or, without a main
     * storage, `Storages: main = PGlite "Main" (default, root); eu = PGlite "Europe"`. Retired
     * storages are marked `(retired)`.
     *
     * @param mainFamily the main storage's family, which the hosting type knows: "SQLite",
     * "DynamoDB + OpenSearch", ... `null`: none is declared.
     */
    public describe(mainFamily: string | null): string {
        const parts: string[] = [];
        if (mainFamily) {
            parts.push(`${MAIN_STORAGE_ID} = ${mainFamily} (root)`);
        }
        for (const storage of this.tenantStorages) {
            const name = `${storage.id} = ${storage.family} "${storage.label}"`;
            if (storage.isDefault) {
                parts.unshift(`${name} (default, root)`);
                continue;
            }
            parts.push(storage.retired ? `${name} (retired)` : name);
        }
        return `Storages: ${parts.join("; ")}`;
    }

    private refuseSecondDefault(
        first: TenantStorageDeclaration,
        second: TenantStorageDeclaration
    ): never {
        throw GracefulError.from(
            new Error("Your project config marks more than one tenant storage with `default`."),
            [
                "A project has one default storage, and both %s and %s are marked with %s.",
                "",
                "Keep it on one of them in your %s config file. If the project already has data, keep it on the storage the root tenant is on."
            ].join("\n"),
            `"${first.id}"`,
            `"${second.id}"`,
            "`default`",
            "webiny.config.tsx"
        );
    }

    private refuseRetiredDefault(storage: TenantStorageDeclaration): never {
        throw GracefulError.from(
            new Error("Your project config retires its default storage."),
            [
                "Tenant storage %s is marked with both %s and %s. The root tenant always runs on the default storage, so it can't be retired.",
                "",
                "Remove %s from it in your %s config file."
            ].join("\n"),
            `"${storage.id}"`,
            "`default`",
            "`retired`",
            "`retired`",
            "webiny.config.tsx"
        );
    }

    private refuseMainStorage(storage: TenantStorageDeclaration): never {
        throw GracefulError.from(
            new Error("Your project config declares a main storage and a default tenant storage."),
            [
                "A project has one default storage, and your config declares %s and marks tenant storage %s with %s.",
                "",
                "Remove one of the two in your %s config file: the main storage, or %s from the tenant storage. If the project already has data, keep the one it runs on."
            ].join("\n"),
            this.mainStorages.describe(),
            `"${storage.id}"`,
            "`default`",
            "webiny.config.tsx",
            "`default`"
        );
    }
}
