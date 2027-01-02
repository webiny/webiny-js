import { z } from "zod";
import { tenantStorageIdentitySchema } from "@webiny/project/tenantStorages/index.js";
import type { TenantStorageDeclaration } from "@webiny/project/tenantStorages/index.js";
import { CloudflareDatabase } from "./CloudflareDatabase.js";
import type { CloudflareDatabaseParams } from "./CloudflareDatabase.js";

const identitySchema = z.object(tenantStorageIdentitySchema);

export type CloudflareStorageParams = z.infer<typeof identitySchema> & CloudflareDatabaseParams;

interface CloudflareStorageData {
    id: string;
    label: string;
    retired: boolean;
    isDefault: boolean;
    database: CloudflareDatabase;
}

interface TenantStorageEntry {
    id: string;
    label: string;
    retired: boolean;
    default?: boolean;
    type: "postgres";
    connection: Record<string, string>;
}

// A tenant storage, and its entry in `WEBINY_TENANT_STORAGES`.
export class CloudflareStorage {
    private constructor(private readonly data: CloudflareStorageData) {}

    static fromParams(params: CloudflareStorageParams): CloudflareStorage {
        return new CloudflareStorage({
            id: params.id,
            label: params.label,
            retired: params.retired === true,
            isDefault: params.default === true,
            database: CloudflareDatabase.create(params)
        });
    }

    withPoolSize(poolSize: number): CloudflareStorage {
        const database = this.data.database.withPoolSize(poolSize);
        return new CloudflareStorage({ ...this.data, database });
    }

    get isDefault(): boolean {
        return this.data.isDefault;
    }

    get database(): CloudflareDatabase {
        return this.data.database;
    }

    toDeclaration(): TenantStorageDeclaration {
        const { id, label, retired, isDefault, database } = this.data;
        const { family, component } = database;
        return { id, label, retired, isDefault, family, component };
    }

    toApiEntry(): TenantStorageEntry {
        const { id, label, retired, isDefault, database } = this.data;
        const entry: TenantStorageEntry = {
            id,
            label,
            retired,
            type: "postgres",
            connection: { ...database.getVariables(), ...database.getSecrets() }
        };
        if (isDefault) {
            entry.default = true;
        }
        return entry;
    }

    toSetupEntry(): TenantStorageEntry {
        const { database } = this.data;
        const entry = this.toApiEntry();
        Object.assign(entry.connection, database.getSetupVariables(), database.getSetupSecrets());
        return entry;
    }
}
