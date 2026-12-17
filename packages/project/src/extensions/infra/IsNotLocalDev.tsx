import React from "react";
import { assertHostingType } from "~/extensions/hosting/assertHostingType.js";
import { useIsLocalDev } from "~/services/GetProjectConfigService/LocalDevContext.js";

export interface IsNotLocalDevProps {
    children: React.ReactNode;
}

// Everywhere except local development (`webiny watch`): a build and `webiny serve`.
export const IsNotLocalDev: React.FC<IsNotLocalDevProps> = ({ children }) => {
    // On AWS, `webiny watch` runs against deployed infrastructure, so it is not local development.
    assertHostingType("Infra.IsNotLocalDev", "standalone");
    const localDev = useIsLocalDev();
    if (localDev) {
        return null;
    }

    return <>{children}</>;
};
