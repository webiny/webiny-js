import { GracefulError } from "@webiny/project";
import type { IProjectConfigModel } from "@webiny/project/abstractions/models/index.js";
import { MainStorages } from "@webiny/project/mainStorage/index.js";
import { DeclaredStorages } from "@webiny/project/tenantStorages/index.js";
import { CloudflarePostgres } from "~/extensions/index.js";
import { CloudflareTenantStorage } from "~/extensions/index.js";
import type { ApiObjectCount } from "./ApiObjectCount.js";
import { CloudflareDatabase } from "./CloudflareDatabase.js";
import { CloudflareStorage } from "./CloudflareStorage.js";
import type { WorkerSettings } from "./WorkerSettings.js";

const TENANT_STORAGES = "WEBINY_TENANT_STORAGES";

// Cloudflare's limit for one variable or secret of a Worker: 5 KB.
const MAX_VARIABLE_BYTES = 5120;

/*
 * Every database a project on Cloudflare declares, and what the deploy needs to know about them: the
 * settings of the API Worker and of the setup Worker, and the region they run in. Only the setup
 * Worker's settings have the schema setup's user and password.
 */
export class CloudflareDatabases {
    private constructor(
        private readonly main: CloudflareDatabase | undefined,
        private readonly tenantStorages: CloudflareStorage[],
        private readonly defaultDatabase: CloudflareDatabase
    ) {}

    static fromProjectConfig(projectConfig: IProjectConfigModel): CloudflareDatabases {
        const [mainExtension] = projectConfig.extensionsByType(CloudflarePostgres);
        const main = mainExtension && CloudflareDatabase.create(mainExtension.params);
        const storages = projectConfig
            .extensionsByType(CloudflareTenantStorage)
            .map(({ params }) => CloudflareStorage.fromParams(params));

        const declared = DeclaredStorages.from({
            mainStorages: MainStorages.fromProjectConfig(projectConfig),
            tenantStorages: storages.map(storage => storage.toDeclaration())
        });
        declared.assertIds();
        declared.assertOneDefault();

        const defaultDatabase = main ?? storages.find(storage => storage.isDefault)?.database;
        if (!defaultDatabase) {
            throw new GracefulError(
                "No database configured. Add <Infra.Core.PlanetScale /> to webiny.config.tsx, or, in a new project, mark one of its <Infra.Core.TenantStorage.PlanetScale> storages with `default`."
            );
        }

        // Each object gives every storage a pool of one size, the default storage's.
        const { poolSize } = defaultDatabase;
        return new CloudflareDatabases(
            main,
            storages.map(storage => storage.withPoolSize(poolSize)),
            defaultDatabase
        );
    }

    getApiSettings(): WorkerSettings {
        const settings: WorkerSettings = { variables: {}, secrets: {} };
        if (this.main) {
            Object.assign(settings.variables, this.main.getVariables());
            Object.assign(settings.secrets, this.main.getSecrets());
        }
        if (this.tenantStorages.length > 0) {
            const entries = this.tenantStorages.map(storage => storage.toApiEntry());
            settings.secrets[TENANT_STORAGES] = JSON.stringify(entries);
        }
        return settings;
    }

    getSetupSettings(): WorkerSettings {
        const settings = this.getApiSettings();
        if (this.main) {
            Object.assign(settings.variables, this.main.getSetupVariables());
            Object.assign(settings.secrets, this.main.getSetupSecrets());
        }
        if (this.tenantStorages.length > 0) {
            const entries = this.tenantStorages.map(storage => storage.toSetupEntry());
            settings.secrets[TENANT_STORAGES] = JSON.stringify(entries);
        }
        return settings;
    }

    // Where the API runs: next to the default storage, which every request reads.
    getRegion(): string {
        const { region, component } = this.defaultDatabase;
        if (!region) {
            throw new GracefulError(
                `Can't tell which cloud region the database of ${component} runs in, so the API can't be placed next to it. Set its \`region\`, e.g. \`region="aws:eu-central-1"\`.`
            );
        }
        return region;
    }

    // Databases behind one pooler share the connections it accepts.
    assertPoolsFit(objects: ApiObjectCount): void {
        const poolers = new Map<string, { clients: number; databases: CloudflareDatabase[] }>();
        for (const database of this.getAll()) {
            const pooler = poolers.get(database.pooler.id) ?? { clients: 0, databases: [] };
            pooler.clients += objects.getMaxConnections(database.poolSize);
            pooler.clients +=
                database === this.defaultDatabase
                    ? objects.getSetupConnections(database.poolSize)
                    : objects.getTenantStorageSetupConnections();
            pooler.databases.push(database);
            poolers.set(database.pooler.id, pooler);
        }

        for (const { clients, databases } of poolers.values()) {
            const [{ pooler, poolSize }] = databases;
            if (clients <= pooler.maxClients) {
                continue;
            }
            const components = databases.map(database => database.component).join(", ");
            throw new GracefulError(
                `A deploy could open ${clients} connections to ${pooler.name}, which accepts ${pooler.maxClients}. ${components}: each of the ${objects.count} API objects, and the one for background tasks, keeps up to ${poolSize} connections per storage, and old and new copies run together during a deploy. Lower \`poolSize\`, set a lower WEBINY_API_OBJECT_COUNT, or move a tenant storage to another database.`
            );
        }
    }

    // The setup Worker's value has all that the API's has, and more, so it is always the larger one.
    assertTenantStoragesFit(): void {
        const value = this.getSetupSettings().secrets[TENANT_STORAGES] ?? "";
        const bytes = Buffer.byteLength(value);
        if (bytes <= MAX_VARIABLE_BYTES) {
            return;
        }
        throw new GracefulError(
            `The project declares ${this.tenantStorages.length} tenant storages, and their settings don't fit in one secret of a Cloudflare Worker: ${TENANT_STORAGES} would be ${bytes} bytes, and Cloudflare accepts ${MAX_VARIABLE_BYTES}. Declare fewer tenant storages.`
        );
    }

    private getAll(): CloudflareDatabase[] {
        const tenants = this.tenantStorages.filter(storage => !storage.isDefault);
        return [this.defaultDatabase, ...tenants.map(storage => storage.database)];
    }
}
