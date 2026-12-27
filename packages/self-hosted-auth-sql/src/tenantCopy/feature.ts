import { createFeature } from "@webiny/feature/api";
import { PgLoginConflictFinder } from "./PgLoginConflictFinder.js";
import { PgLoginsReader } from "./PgLoginsReader.js";
import { PgLoginsWriter } from "./PgLoginsWriter.js";
import { SqlTenantLogins } from "./TenantLogins.js";

/* A tenant's logins move with it from one Postgres storage to another. */
export const PgLoginsTenantCopyFeature = createFeature({
    name: "SelfHostedAuthSql/PgTenantCopy",
    register(container) {
        container.register(SqlTenantLogins);
        container.register(PgLoginsReader);
        container.register(PgLoginsWriter);
        container.register(PgLoginConflictFinder);
    }
});
