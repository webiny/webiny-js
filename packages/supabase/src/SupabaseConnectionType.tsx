import React from "react";
import { ApiExtension, BuildParam } from "@webiny/project/extensions/index.js";
import { SqlConnectionTypeBuildParam } from "@webiny/api-core-sql/connectionErrors/SqlConnectionTypeBuildParam.js";
import { SUPABASE_CONNECTION_TYPE } from "./connectionTypeName.js";

interface SupabaseConnectionTypeProps {
    /** The storage's id; none for the default storage. */
    storageId?: string;
}

/**
 * Makes a Supabase storage's connections ask only Supabase's error handlers:
 * - the storage's `SqlConnectionType/<storage id>` build param names the `supabase` type. A build
 *   param is written into the API's code, so it takes no space in the functions' env.
 * - an API extension registers that type and Webiny's Supavisor handler. Every Supabase storage
 *   renders it, and the API imports it once. A plain extension, as any feature's: the API reads the
 *   type and its handlers at start (`attachSqlConnectionErrorHandlers`).
 *
 * The same in AWS and standalone projects.
 */
export const SupabaseConnectionType = ({ storageId }: SupabaseConnectionTypeProps) => {
    return (
        <>
            <ApiExtension
                src={import.meta.dirname + "/api/SupabaseConnectionErrors.js"}
                exportName={"SupabaseConnectionErrors"}
            />
            <BuildParam
                paramName={SqlConnectionTypeBuildParam.forStorage(storageId).key}
                value={SUPABASE_CONNECTION_TYPE}
            />
        </>
    );
};
