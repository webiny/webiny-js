import { KnexClient } from "@webiny/api-core-sql";
import { SqlSchemaSetup } from "@webiny/api-core-sql";
import { TableName } from "~/TableName/abstractions.js";
import { WebsocketsConnectionRegistryImpl } from "~/WebsocketsConnectionRegistry.js";

/** The `websockets` schema setup step: the connections table, created and migrated. */
class WebsocketsSchemaSetupImpl implements SqlSchemaSetup.Interface {
    public readonly name = "websockets";

    public constructor(
        private readonly knex: KnexClient.Interface,
        private readonly tableName: TableName.Interface
    ) {}

    public setup(): Promise<void> {
        const registry = new WebsocketsConnectionRegistryImpl(this.knex, this.tableName);
        return registry.setupSchema();
    }
}

export const WebsocketsSchemaSetup = SqlSchemaSetup.createImplementation({
    implementation: WebsocketsSchemaSetupImpl,
    dependencies: [KnexClient, TableName]
});
