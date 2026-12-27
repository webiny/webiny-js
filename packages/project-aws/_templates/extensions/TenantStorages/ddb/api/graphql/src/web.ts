/**
 * Entry of the Lambda web function, built unless the project sets
 * `<Infra.Api.WebFunction enabled={false} />`: the DynamoDB default storage, with the Postgres
 * storages tenants can be placed on (`<Infra.Core.TenantStorage.AuroraPostgres>`).
 *
 * Unlike `index.ts`, importing this module starts an HTTP server, so it is a separate entry and a
 * separate bundle (`build-web/`), never part of `handler.mjs`. The web function serves the HTTP routes;
 * every other invocation still goes to the regular `graphql` Lambda built from `index.ts`.
 */
import { startAwsDdbWebApi } from "@webiny/api-composition-aws-ddb";
import { createAwsPgTenantStorages } from "@webiny/api-composition-aws-pg";
import { extensions } from "./extensions";

startAwsDdbWebApi({ extensions, tenantStorages: createAwsPgTenantStorages() }).catch(err => {
    console.error("Failed to start the web API server.", err);
    process.exit(1);
});
