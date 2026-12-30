import React from "react";
import { ApiExtension, BuildParam } from "@webiny/project/extensions/index.js";
import { SqlConnectionTypeBuildParam } from "@webiny/api-core-sql/connectionErrors/SqlConnectionTypeBuildParam.js";
import { PLANETSCALE_CONNECTION_TYPE } from "./connectionTypeName.js";

interface PlanetScaleConnectionTypeProps {
    /** The storage's id; none for the default storage. */
    storageId?: string;
}

/**
 * Makes a PlanetScale storage's connections ask only PlanetScale's error handlers:
 * - the storage's `SqlConnectionType/<storage id>` build param names the `planetscale` type. A
 *   build param is written into the API's code, so it takes no space in the functions' env.
 * - an API extension registers that type and Webiny's PgBouncer handler. Every PlanetScale storage
 *   renders it, and the API imports it once. A plain extension, as any feature's: the API reads the
 *   type and its handlers at start (`attachSqlConnectionErrorHandlers`).
 *
 * The same in AWS and standalone projects.
 */
export const PlanetScaleConnectionType = ({ storageId }: PlanetScaleConnectionTypeProps) => {
    return (
        <>
            <ApiExtension
                src={import.meta.dirname + "/api/PlanetScaleConnectionErrors.js"}
                exportName={"PlanetScaleConnectionErrors"}
            />
            <BuildParam
                paramName={SqlConnectionTypeBuildParam.forStorage(storageId).key}
                value={PLANETSCALE_CONNECTION_TYPE}
            />
        </>
    );
};
