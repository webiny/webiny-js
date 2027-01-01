import React from "react";
import { ProjectHosting } from "~/extensions/hosting/ProjectHosting.js";
import { useIsLocalDev } from "~/services/GetProjectConfigService/useIsLocalDev.js";

export interface IsLocalDevProps {
    children: React.ReactNode;
}

export const IsLocalDev: React.FC<IsLocalDevProps> = ({ children }) => {
    // On AWS, `webiny watch` runs against deployed infrastructure, so it is not local development.
    ProjectHosting.assertCurrentSupports("Infra.IsLocalDev", ["standalone", "cloudflare"]);
    const localDev = useIsLocalDev();
    if (!localDev) {
        return null;
    }

    return <>{children}</>;
};
