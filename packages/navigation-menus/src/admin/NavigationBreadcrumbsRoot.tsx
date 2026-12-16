import React from "react";
import { AdminConfig } from "@webiny/app-admin/exports/admin.js";
import { usePermissions } from "./presentation/security/usePermissions.js";
import { Routes } from "./routes.js";

/**
 * The shared leading breadcrumb of every navigation route. It links to the menu list only for a
 * user with menu access; for a settings-only user that link would lead nowhere.
 */
export const NavigationBreadcrumbsRoot = () => {
    const permissions = usePermissions();
    if (!permissions.canAccess("menu")) {
        return <AdminConfig.Breadcrumb name="navigation" label="Navigation" />;
    }
    return (
        <AdminConfig.Breadcrumb name="navigation" label="Navigation" to={{ route: Routes.List }} />
    );
};
