import React from "react";
import { assertHostingType } from "~/extensions/hosting/assertHostingType.js";
import { WATCH_RUN_ENV_VAR } from "./watchRunEnvVar.js";

export interface WatchIsProps {
    children: React.ReactNode;
}

// Only under `webiny watch`, i.e. local development. A build and `webiny serve` skip its children.
export const WatchIs: React.FC<WatchIsProps> = ({ children }) => {
    // On AWS, `webiny watch` runs against deployed infrastructure, so it is not local development.
    assertHostingType("Infra.Watch.Is", "standalone");
    if (process.env[WATCH_RUN_ENV_VAR] !== "true") {
        return null;
    }

    return <>{children}</>;
};
