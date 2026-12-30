import type { TenantStorageAuroraPostgresParams } from "@webiny/project-extensions-aws/extensions/TenantStorageAuroraPostgres.js";
import type { ExternalTenantStorageParams } from "@webiny/project-extensions-aws/extensions/ExternalTenantStorage.js";
import {
    POSTGRES_DEFAULT_MAX_CAPACITY,
    POSTGRES_DEFAULT_MIN_CAPACITY,
    POSTGRES_DEFAULT_READERS
} from "@webiny/project-extensions-aws/extensions/AuroraPostgresCluster.js";
import type { TenantStorageDeclaration } from "@webiny/project/tenantStorages/index.js";
import type { TenantStorageOutput } from "~/pulumi/apps/common/CoreOutput.js";
import type { TenantStorageEntry } from "~/pulumi/apps/api/ApiTenantStorages.js";
import { AURORA_POSTGRES_FAMILY } from "./storageFamilies.js";

/** How `<Infra.Core.TenantStorage.AuroraPostgres>` is named in errors and in the storages line. */
export const TENANT_STORAGE_AURORA_POSTGRES = "<Infra.Core.TenantStorage.AuroraPostgres>";

/**
 * The cluster the core creates for an `<Infra.Core.TenantStorage.AuroraPostgres>`, defaults filled
 * in.
 */
export interface AuroraClusterSettings {
    minCapacity: number;
    maxCapacity: number;
    readers: number;
    rdsProxy: boolean;
}

/**
 * An `<Infra.Core.TenantStorage.AuroraPostgres>`: a storage with the cluster the core creates for
 * it.
 */
export type AuroraPostgresTenantStorage = TenantStorage & {
    readonly cluster: AuroraClusterSettings;
};

/** What the storage's record in the core stack's `storages` output holds, besides a cluster's outputs. */
export type TenantStorageRecord = Pick<
    TenantStorageOutput,
    "id" | "label" | "retired" | "default" | "family" | "component" | "external"
>;

/**
 * One extra storage tenants can be placed on: an `<Infra.Core.TenantStorage.AuroraPostgres>`, whose
 * cluster the core creates, or an external one (`ExternalTenantStorage`), in a database Webiny
 * doesn't create and whose provider gives the API its connection. Hydrated from the config's
 * declarations (`fromAurora`, `fromExternal`) or from the core stack's `storages` output
 * (`fromDeployed`), which `toOutput` writes.
 */
export class TenantStorage implements TenantStorageDeclaration {
    /**
     * The bytes a storage's entry in the API's tenant storages' secret takes without its label: the
     * hosts, roles and secret ARNs of a storage with a long id.
     */
    private static readonly SECRET_ENTRY_SIZE = 800;

    /** The characters a secret's ARN takes in an IAM policy, without the storage's id. */
    private static readonly POLICY_ARN_SIZE = 115;

    /** What a component's name started with before 6.6.0, when they were in `Infra.TenantStorage`. */
    private static readonly OLD_COMPONENT_PREFIX = /^<Infra\.TenantStorage\./;

    private constructor(
        public readonly id: string,
        public readonly label: string,
        public readonly retired: boolean,
        /** The storage's family as a person reads it: "Aurora Postgres", "Supabase". */
        public readonly family: string,
        /** The component that declares it: `<Infra.Core.TenantStorage.AuroraPostgres>`. */
        public readonly component: string,
        private readonly external: boolean,
        /** Declared Aurora storages only: the cluster the core creates for it. */
        public readonly cluster: AuroraClusterSettings | undefined,
        /** Marked with `default`: the project's default storage, in place of a main one. */
        public readonly isDefault: boolean,
        /**
         * Declared external storages only: the web function's connection pool size when this is the
         * default storage. `undefined`: Webiny's own.
         */
        public readonly poolSize: number | undefined = undefined
    ) {}

    /** An `<Infra.Core.TenantStorage.AuroraPostgres>`, with its cluster's defaults filled in. */
    public static fromAurora(
        params: TenantStorageAuroraPostgresParams
    ): AuroraPostgresTenantStorage {
        return new TenantStorage(
            params.id,
            params.label,
            params.retired === true,
            AURORA_POSTGRES_FAMILY,
            TENANT_STORAGE_AURORA_POSTGRES,
            false,
            {
                minCapacity: params.minCapacity ?? POSTGRES_DEFAULT_MIN_CAPACITY,
                maxCapacity: params.maxCapacity ?? POSTGRES_DEFAULT_MAX_CAPACITY,
                readers: params.readers ?? POSTGRES_DEFAULT_READERS,
                rdsProxy: params.rdsProxy === true
            },
            params.default === true
        ) as AuroraPostgresTenantStorage;
    }

    /**
     * A storage in a database Webiny doesn't create (`ExternalTenantStorage`, a provider's own). A
     * provider that still passes its component's old name gets the current one, as a deployed
     * storage does.
     */
    public static fromExternal(params: ExternalTenantStorageParams): TenantStorage {
        return new TenantStorage(
            params.id,
            params.label,
            params.retired === true,
            params.family,
            TenantStorage.currentComponent(params.component),
            true,
            undefined,
            params.default === true,
            params.poolSize
        );
    }

    /**
     * A storage the core was deployed with. A core deployed before a storage's component and family
     * were recorded had only Aurora storages; an external one recorded without its family is named
     * by its component. A component recorded under its old name gets its current one.
     */
    public static fromDeployed(output: TenantStorageOutput): TenantStorage {
        const external = output.external === true;
        const component = output.component
            ? TenantStorage.currentComponent(output.component)
            : TENANT_STORAGE_AURORA_POSTGRES;
        return new TenantStorage(
            output.id,
            output.label,
            output.retired === true,
            output.family ?? (external ? component : AURORA_POSTGRES_FAMILY),
            component,
            external,
            undefined,
            output.default === true
        );
    }

    /**
     * A component by its current name, whether a deployed core recorded it or a provider declares it
     * by the old one. Compared as written, a storage would look declared by another component when
     * only the name changed, and the deploy guard's messages would tell people to put back a
     * component that no longer exists.
     */
    private static currentComponent(component: string): string {
        return component.replace(TenantStorage.OLD_COMPONENT_PREFIX, "<Infra.Core.TenantStorage.");
    }

    /** In a database Webiny doesn't create: its provider gives the API its connection. */
    public isExternal(): boolean {
        return this.external;
    }

    /** The core creates its cluster, and the api app connects to it itself. */
    public ownsCluster(): boolean {
        return !this.external;
    }

    /**
     * Whether `declared`, the storage the config now declares under this one's id, if any, keeps it.
     * Missing, or declared by another component (a cluster swapped for an external database, or one
     * provider for another), it doesn't: tenants on it would find their data gone.
     */
    public isKeptBy(declared: TenantStorage | undefined): boolean {
        return !!declared && declared.component === this.component;
    }

    /**
     * How many secrets its passwords are in: one for a cluster, and two for an external storage,
     * whose schema setup logs in as a role of its own.
     */
    public secretCount(): number {
        return this.ownsCluster() ? 1 : 2;
    }

    /** About how many bytes its entry (`toEntry`) takes, before its database exists. */
    public estimateSecretEntrySize(): number {
        return TenantStorage.SECRET_ENTRY_SIZE + Buffer.byteLength(this.label, "utf8");
    }

    /** About how many characters its secrets' ARNs take in the policies of a role that reads them. */
    public estimatePolicySize(): number {
        return this.secretCount() * (TenantStorage.POLICY_ARN_SIZE + this.id.length);
    }

    /** Its entry in the API's tenant storages' secret, with the connection the API runs it on. */
    public toEntry(connection: TenantStorageEntry["connection"]): TenantStorageEntry {
        const entry: TenantStorageEntry = {
            id: this.id,
            label: this.label,
            retired: this.retired,
            type: "postgres",
            connection
        };
        if (this.isDefault) {
            entry.default = true;
        }
        return entry;
    }

    /**
     * Its record in the core stack's `storages` output, which `fromDeployed` reads back. A cluster's
     * connection outputs go next to it; an external storage is marked `external` and has none.
     */
    public toOutput(): TenantStorageRecord {
        const record: TenantStorageRecord = {
            id: this.id,
            label: this.label,
            retired: this.retired,
            family: this.family,
            component: this.component
        };
        if (this.external) {
            record.external = true;
        }
        if (this.isDefault) {
            record.default = true;
        }
        return record;
    }
}
