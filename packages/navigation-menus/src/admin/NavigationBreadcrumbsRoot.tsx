import React from "react";
import { AdminConfig } from "@webiny/app-admin/exports/admin.js";
import { usePermissions } from "./presentation/security/usePermissions.js";
import { Routes } from "./routes.js";

// Settings-only users get no link to the menu list: it would lead nowhere.
export const NavigationBreadcrumbsRoot = () => {
    const permissions = usePermissions();
    if (!permissions.canAccess("menu")) {
        return <AdminConfig.Breadcrumb name="navigation" label="Navigation" />;
    }
    return (
        <AdminConfig.Breadcrumb name="navigation" label="Navigation" to={{ route: Routes.List }} />
    );
};
