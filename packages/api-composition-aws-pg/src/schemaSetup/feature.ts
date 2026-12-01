import { createFeature } from "@webiny/feature/api";
import type { Container } from "@webiny/di";
import { SqlSchemaSetupInputType } from "./SqlSchemaSetupInputType.js";
import { SetupSqlSchemaHandler } from "./SetupSqlSchemaHandler.js";
import { SqlSchemaSetupServiceImplementation } from "./SqlSchemaSetupService.js";
import { SqlSchemaSetupTenantSource } from "./SqlSchemaSetupTenantSource.js";

/* The root containers the setup is registered in: the default storage and each extra one ask. */
const registeredIn = new WeakSet<Container>();

/**
 * The deploy-time schema setup, registered in the root container: the event the deployment invokes
 * the API's function with, its handler, and the service that does the setup. The connections it runs
 * on (`SqlSchemaSetupConnection`, one per SQL storage) are registered by whoever registers the
 * storage. Registered once per container, however many SQL storages ask for it: a Postgres default
 * storage and every extra one do.
 */
export const SqlSchemaSetupFeature = createFeature({
    name: "SqlSchemaSetupFeature",
    register(container: Container) {
        if (registeredIn.has(container)) {
            return;
        }
        registeredIn.add(container);
        container.register(SqlSchemaSetupInputType);
        container.register(SqlSchemaSetupTenantSource);
        container.register(SetupSqlSchemaHandler);
        container.register(SqlSchemaSetupServiceImplementation).inSingletonScope();
    }
});
