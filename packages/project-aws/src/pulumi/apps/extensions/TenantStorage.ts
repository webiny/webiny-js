import type { TenantStorageAuroraPostgresParams } from "@webiny/project-extensions-aws/extensions/TenantStorageAuroraPostgres.js";
import type { ExternalTenantStorageParams } from "@webiny/project-extensions-aws/extensions/ExternalTenantStorage.js";
import {
    POSTGRES_DEFAULT_MAX_CAPACITY,
    POSTGRES_DEFAULT_MIN_CAPACITY,
    POSTGRES_DEFAULT_READERS
} from "@webiny/project-extensions-aws/extensions/AuroraPostgresCluster.js";
import type { TenantStorageDeclaration } from "@webiny/project/tenantStorages/index.js";
import type { TenantStorageOutput } from "~/pulumi/apps/common/CoreOutput.js";
import { DefaultStorage } from "./DefaultStorage.js";

/** How `<Infra.TenantStorage.AuroraPostgres>` is named in errors and in the storages line. */
export const TENANT_STORAGE_AURORA_POSTGRES = "<Infra.TenantStorage.AuroraPostgres>";

/** The cluster the core creates for an `<Infra.TenantStorage.AuroraPostgres>`, defaults filled in. */
export interface AuroraClusterSettings {
    minCapacity: number;
    maxCapacity: number;
    readers: number;
    rdsProxy: boolean;
}

/** An `<Infra.TenantStorage.AuroraPostgres>`: a storage with the cluster the core creates for it. */
export type AuroraPostgresTenantStorage = TenantStorage & {
    readonly cluster: AuroraClusterSettings;
};

/** What the storage's record in the core stack's `storages` output holds, besides a cluster's outputs. */
export type TenantStorageRecord = Pick<
    TenantStorageOutput,
    "id" | "label" | "retired" | "family" | "component" | "external"
>;

/* An AWS-generated part of a name, as long as AWS makes it, and the longest region name. */
const generated = (length: number) => "x".repeat(length);
const LONGEST_REGION = "xx-xxxxxxxxx-1";

/**
 * One extra storage tenants can be placed on: an `<Infra.TenantStorage.AuroraPostgres>`, whose
 * cluster the core creates, or an external one (`ExternalTenantStorage`), in a database Webiny
 * doesn't create and whose provider gives the API its connection. Hydrated from the config's
 * declarations (`fromAurora`, `fromExternal`) or from the core stack's `storages` output
 * (`fromDeployed`), which `toOutput` writes.
 */
export class TenantStorage implements TenantStorageDeclaration {
    private constructor(
        public readonly id: string,
        public readonly label: string,
        public readonly retired: boolean,
        /** The storage's family as a person reads it: "Aurora Postgres", "Supabase". */
        public readonly family: string,
        /** The component that declares it: `<Infra.TenantStorage.AuroraPostgres>`. */
        public readonly component: string,
        private readonly external: boolean,
        /** Declared Aurora storages only: the cluster the core creates for it. */
        public readonly cluster: AuroraClusterSettings | undefined,
        /** External storages only: the most bytes its entry takes, as its provider estimates it. */
        private readonly envSize: number | undefined
    ) {}

    /** An `<Infra.TenantStorage.AuroraPostgres>`, with its cluster's defaults filled in. */
    public static fromAurora(
        params: TenantStorageAuroraPostgresParams
    ): AuroraPostgresTenantStorage {
        return new TenantStorage(
            params.id,
            params.label,
            params.retired === true,
            DefaultStorage.AURORA_POSTGRES,
            TENANT_STORAGE_AURORA_POSTGRES,
            false,
            {
                minCapacity: params.minCapacity ?? POSTGRES_DEFAULT_MIN_CAPACITY,
                maxCapacity: params.maxCapacity ?? POSTGRES_DEFAULT_MAX_CAPACITY,
                readers: params.readers ?? POSTGRES_DEFAULT_READERS,
                rdsProxy: params.rdsProxy === true
            },
            undefined
        ) as AuroraPostgresTenantStorage;
    }

    /** A storage in a database Webiny doesn't create (`ExternalTenantStorage`, a provider's own). */
    public static fromExternal(params: ExternalTenantStorageParams): TenantStorage {
        return new TenantStorage(
            params.id,
            params.label,
            params.retired === true,
            params.family,
            params.component,
            true,
            undefined,
            params.envSize
        );
    }

    /**
     * A storage the core was deployed with. A core deployed before a storage's component and family
     * were recorded had only Aurora storages; an external one recorded without its family is named
     * by its component.
     */
    public static fromDeployed(output: TenantStorageOutput): TenantStorage {
        const external = output.external === true;
        const component = output.component ?? TENANT_STORAGE_AURORA_POSTGRES;
        return new TenantStorage(
            output.id,
            output.label,
            output.retired === true,
            output.family ?? (external ? component : DefaultStorage.AURORA_POSTGRES),
            component,
            external,
            undefined,
            undefined
        );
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
     * The most bytes its entry in `WEBINY_TENANT_STORAGES` takes, before its database exists. An
     * external storage whose provider estimates it (`envSize`) takes that many; any other is estimated
     * as an Aurora storage: its own id and label, and hosts and a secret ARN as long as AWS names them
     * for that id (`getTenantStoragesLambdaEnv` builds the real one from the core's outputs).
     */
    public estimateEnvSize(): number {
        if (this.envSize !== undefined) {
            return this.envSize;
        }
        const name = `${generated(8)}-storage-${this.id}-pg`;
        const region = LONGEST_REGION;
        const entry = {
            id: this.id,
            label: this.label,
            retired: false,
            type: "postgres",
            connection: {
                WEBINY_PG_HOST: `${name}-proxy-${generated(7)}.proxy-${generated(12)}.${region}.rds.amazonaws.com`,
                WEBINY_PG_WRITER_HOST: `${name}-db-${generated(7)}.cluster-${generated(12)}.${region}.rds.amazonaws.com`,
                WEBINY_PG_PORT: "5432",
                WEBINY_PG_DATABASE: generated(8),
                WEBINY_PG_USER: generated(8),
                WEBINY_PG_SECRET_ARN: `arn:aws:secretsmanager:${region}:${generated(12)}:secret:${name}-db-${generated(7)}-${generated(6)}`,
                WEBINY_PG_SSL: "true"
            }
        };
        return Buffer.byteLength(JSON.stringify(entry), "utf8");
    }

    /**
     * Its record in the core stack's `storages` output, which `fromDeployed` reads back. A cluster's
     * connection outputs go next to it; an external storage is marked `external` and has none.
     */
    public toOutput(): TenantStorageRecord {
        return {
            id: this.id,
            label: this.label,
            retired: this.retired,
            family: this.family,
            component: this.component,
            ...(this.external ? { external: true } : {})
        };
    }
}
