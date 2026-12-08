import React from "react";
import { AdminConfig } from "~/config/AdminConfig.js";
import { defaultHorizontalLogo } from "./Tenant/defaultLogo.js";
import { defaultSquareLogo } from "./Tenant/defaultLogo.js";

export const Tenant = React.memo(() => {
    const { Title, Logo } = AdminConfig;
    return (
        <AdminConfig.Public>
            <Title value={"Webiny"} />
            <Logo squareLogo={defaultSquareLogo} horizontalLogo={defaultHorizontalLogo} />
        </AdminConfig.Public>
    );
});

Tenant.displayName = "Tenant";
