import React from "react";
import { assertHostingType } from "~/extensions/hosting/assertHostingType.js";
import { useIsLocalDev } from "~/services/GetProjectConfigService/LocalDevContext.js";

export interface IsLocalDevProps {
    children: React.ReactNode;
}

// Local development means `webiny watch`. A build and `webiny serve` skip its children.
export const IsLocalDev: React.FC<IsLocalDevProps> = ({ children }) => {
    // On AWS, `webiny watch` runs against deployed infrastructure, so it is not local development.
    assertHostingType("Infra.IsLocalDev", "standalone");
    const localDev = useIsLocalDev();
    if (!localDev) {
        return null;
    }

    return <>{children}</>;
};
