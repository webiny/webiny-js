import { createFeature } from "@webiny/feature/api";
import { CoreDataReadersFeature } from "@webiny/api-core/features/tenancy/CoreDataReaders/index.js";
import { ApiKeysWriter } from "./ApiKeysWriter.js";
import { SqlCoreTables } from "./CoreTables.js";
import { KeyValuesWriter } from "./KeyValuesWriter.js";
import { PgKeyValuesReader } from "./PgKeyValuesReader.js";
import { RolesWriter } from "./RolesWriter.js";
import { TeamsWriter } from "./TeamsWriter.js";
import { UsersWriter } from "./UsersWriter.js";

/* Tenants can move away from Postgres, and to it. Not registered on SQLite. */
export const PgCoreTenantCopyFeature = createFeature({
    name: "ApiCoreSql/PgTenantCopy",
    register(container) {
        container.register(SqlCoreTables);

        CoreDataReadersFeature.register(container);
        // One per tenant scope: it keeps the keys between pages.
        container.register(PgKeyValuesReader).inSingletonScope();

        container.register(RolesWriter);
        container.register(TeamsWriter);
        container.register(ApiKeysWriter);
        container.register(UsersWriter);
        container.register(KeyValuesWriter);
    }
});
