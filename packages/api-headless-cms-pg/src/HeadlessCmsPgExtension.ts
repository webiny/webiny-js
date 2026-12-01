import { createFeature } from "@webiny/feature/api/index.js";
import { isPostgresScope } from "@webiny/api-core-sql";
import { HeadlessCmsPgFeature } from "./HeadlessCmsPgFeature.js";

/**
 * The API extension `<HeadlessCmsPg />` adds to the project: the Postgres CMS storage, on the
 * Postgres SQL storage (`createPgStorage`). Its own module, so the API bundle imports only the
 * storage, not the project extension.
 *
 * Extensions register in every tenant scope, but a deploy can run tenants on several storages (a
 * SQLite or DynamoDB default with an extra Postgres storage). The module registers only in a scope
 * whose connection is Postgres, so a scope on another storage keeps that storage's own CMS. The same
 * goes for the schema setup: its `cms` step runs only in the setups of Postgres storages.
 */
export const HeadlessCmsPgExtension = createFeature({
    name: "HeadlessCmsPgExtension",
    register(container) {
        if (!isPostgresScope(container)) {
            return;
        }
        HeadlessCmsPgFeature.register(container);
    }
});
