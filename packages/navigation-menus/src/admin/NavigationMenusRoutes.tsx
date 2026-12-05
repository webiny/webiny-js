import React from "react";
import { AdminConfig } from "@webiny/app-admin/exports/admin.js";
import { AdminLayout } from "@webiny/app-admin/exports/admin/ui.js";
import { useRouter } from "@webiny/app/exports/admin/router.js";
import { ReactComponent as NavigationIcon } from "@webiny/icons/account_tree.svg";
import { HasPermission } from "./presentation/security/HasPermission.js";
import { PlaceholderView } from "./presentation/Placeholder/components/PlaceholderView.js";
import { MenuListView } from "./presentation/MenuList/components/MenuListView.js";
import { Routes } from "./routes.js";

const { Menu, Route } = AdminConfig;

// Shared leading breadcrumb for all navigation menu routes.
const NavigationBreadcrumbsRoot = () => (
    <AdminConfig.Breadcrumb name="navigation" label="Navigation" to={{ route: Routes.List }} />
);

export const NavigationMenusRoutes = () => {
    const { getLink } = useRouter();

    return (
        <AdminConfig>
            <HasPermission entity="menu">
                <Route
                    route={Routes.List}
                    element={
                        <AdminLayout title="Menus">
                            <NavigationBreadcrumbsRoot />
                            <MenuListView />
                        </AdminLayout>
                    }
                />
                <Route
                    route={Routes.Editor}
                    element={
                        <AdminLayout title="Menu">
                            <NavigationBreadcrumbsRoot />
                            <AdminConfig.Breadcrumb name="navigation.editor" label="Menu" />
                            <PlaceholderView title="Menu editor" />
                        </AdminLayout>
                    }
                />
                <Menu
                    name="navigation"
                    element={
                        <Menu.Item
                            text="Navigation"
                            icon={
                                <Menu.Link.Icon label="Navigation" element={<NavigationIcon />} />
                            }
                        />
                    }
                />
                <Menu
                    name="navigation.menus"
                    parent="navigation"
                    element={<Menu.Link text="Menus" to={getLink(Routes.List)} pinnable={true} />}
                />
            </HasPermission>
            <HasPermission entity="settings">
                <Route
                    route={Routes.Settings}
                    element={
                        <AdminLayout title="Navigation settings">
                            <NavigationBreadcrumbsRoot />
                            <AdminConfig.Breadcrumb name="navigation.settings" label="Settings" />
                            <PlaceholderView title="Navigation settings" />
                        </AdminLayout>
                    }
                />
            </HasPermission>
        </AdminConfig>
    );
};
