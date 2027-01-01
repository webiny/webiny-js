import { createFeature } from "@webiny/feature/api";
import { isPostgresScope } from "@webiny/api-core-sql";
import { isSqlScope } from "@webiny/api-core-sql";
import { SelfHostedAuthSqlFeature } from "./SelfHostedAuthSqlFeature.js";
import { PgLoginsTenantCopyFeature } from "./tenantCopy/feature.js";

/**
 * The API extension `<SelfHostedAuthSql />` adds to the project: the login storage (credentials and
 * password reset codes) on the scope's SQL connection, and the schema setup step that creates its
 * tables. Its own module, so the API bundle imports only the storage, not the project extension.
 *
 * Extensions register in every tenant scope, on whichever storage the tenant runs. The module
 * registers only in a scope whose storage is SQL, so a scope on another storage keeps that
 * storage's own login storage.
 */
export const SelfHostedAuthSqlExtension = createFeature({
    name: "SelfHostedAuthSqlExtension",
    register(container) {
        if (!isSqlScope(container)) {
            return;
        }
        SelfHostedAuthSqlFeature.register(container);
        if (isPostgresScope(container)) {
            PgLoginsTenantCopyFeature.register(container);
        }
    }
});
