import { createFeature } from "@webiny/feature/api";
import { SqlConnectionType } from "@webiny/api-core-sql";
import { PLANETSCALE_CONNECTION_TYPE } from "~/connectionTypeName.js";
import { PlanetScaleConnectionErrorHandler } from "./abstractions.js";
import { PgBouncerConnectionErrorHandler } from "./PgBouncerConnectionErrorHandler.js";

/** The `planetscale` connection type: its connections ask `PlanetScaleConnectionErrorHandler`. */
const planetScaleConnectionType: SqlConnectionType.Interface = {
    name: PLANETSCALE_CONNECTION_TYPE,
    getErrorHandlerAbstraction: () => PlanetScaleConnectionErrorHandler
};

/**
 * The API's root extension `<Infra.PlanetScale />` and `<Infra.TenantStorage.PlanetScale>` add
 * (`<ApiExtension root>`), once however many PlanetScale storages a project has: the `planetscale`
 * connection type, and Webiny's handler of PgBouncer's errors. Each PlanetScale storage names the
 * type in its `SqlConnectionType/<storage id>` build param.
 */
export const PlanetScaleConnectionErrors = createFeature({
    name: "PlanetScaleConnectionErrors",
    register(container) {
        container.registerInstance(SqlConnectionType, planetScaleConnectionType);
        container.register(PgBouncerConnectionErrorHandler);
    }
});
