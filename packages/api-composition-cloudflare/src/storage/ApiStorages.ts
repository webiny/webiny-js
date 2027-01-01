import type { Knex } from "knex";
import type { Container } from "@webiny/di";
import { attachSqlConnectionErrorHandlers } from "@webiny/api-core-sql";
import { DefaultStorageCheck } from "@webiny/api-core-sql";
import { SqlStorages } from "@webiny/api-core-sql";
import type { SqlStorage } from "@webiny/api-core-sql";
import { getRootRequestContainer } from "@webiny/api-composition-core";
import { createPgConnection } from "@webiny/api-storage-pg";
import { createPgStorage } from "@webiny/api-storage-pg";
import { createPgTenantStorages } from "@webiny/api-storage-pg";
import { readPgSchemaSetupEnv } from "@webiny/api-storage-pg";
import type { CloudflareApiConfig } from "~/api/types.js";
import type { PgSettings } from "~/api/types.js";
import { DatabaseDistance } from "./DatabaseDistance.js";
import { LostConnections } from "./LostConnections.js";
import { PgPoolSettings } from "./PgPoolSettings.js";
import { PoolState } from "./PoolState.js";
import { SocketCork } from "./SocketCork.js";

export class ApiStorages {
    private constructor(private readonly storages: SqlStorages) {}

    static create(config: CloudflareApiConfig, schemaManaged: boolean): ApiStorages {
        SocketCork.install();
        const open =
            config.connect ?? ((settings: PgSettings) => createPgConnection({ env: settings }));
        const connect = (settings: PgSettings): Knex => {
            const pooled = PgPoolSettings.withDefaults(settings);
            const knex = open(pooled);
            return LostConnections.keepOutOfPool(knex);
        };

        const storages = createPgTenantStorages({
            ids: config.tenantStorages?.ids ?? [],
            defaultId: config.tenantStorages?.defaultId,
            connect,
            schemaManaged
        });
        if (config.mainStorage === false) {
            return new ApiStorages(SqlStorages.from({ storages }));
        }

        const setupSettings = readPgSchemaSetupEnv();
        const storage = createPgStorage({
            knex: connect(process.env),
            setupKnex: setupSettings ? () => connect(setupSettings) : undefined,
            schemaManaged
        });
        return new ApiStorages(SqlStorages.from({ storage, storages }));
    }

    async register(root: Container): Promise<void> {
        for (const storage of this.all()) {
            storage.register(root);
        }
        const { container, registrationError } = await getRootRequestContainer(root);
        attachSqlConnectionErrorHandlers({
            root,
            requestContainer: container,
            registrationError
        });
    }

    async assertDefaultUnchanged(): Promise<void> {
        const check = DefaultStorageCheck.of(this.storages);
        await check.assertUnchanged();
    }

    measureDistance(): Promise<number> {
        const { knex } = this.storages.getDefault();
        return DatabaseDistance.measure(knex);
    }

    getPoolStates(): PoolState[] {
        return this.all().map(storage => PoolState.of(storage));
    }

    async close(): Promise<void> {
        await Promise.all(this.all().map(storage => storage.knex.destroy()));
    }

    private all(): SqlStorage[] {
        return this.storages.inRegistrationOrder();
    }
}
