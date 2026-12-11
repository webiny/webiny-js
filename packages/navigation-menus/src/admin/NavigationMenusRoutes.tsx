import React from "react";
import { AdminConfig } from "@webiny/app-admin/exports/admin.js";
import { AdminLayout } from "@webiny/app-admin/exports/admin/ui.js";
import { useRoute, useRouter } from "@webiny/app/exports/admin/router.js";
import { ReactComponent as NavigationIcon } from "@webiny/icons/account_tree.svg";
import { HasPermission } from "./presentation/security/HasPermission.js";
import { NavigationSettingsView } from "./presentation/NavigationSettings/components/NavigationSettingsView.js";
import { MenuListView } from "./presentation/MenuList/components/MenuListView.js";
import { MenuEditorView } from "./presentation/MenuEditor/components/MenuEditorView.js";
import { NavigationBreadcrumbsRoot } from "./NavigationBreadcrumbsRoot.js";
import { Routes } from "./routes.js";

const { Menu, Route } = AdminConfig;

/** The editor's route params; the view loads again on every change of them (Decision 22). */
const MenuEditorRoute = () => {
    const { route } = useRoute(Routes.Editor);
    return (
        <MenuEditorView
            menuId={route.params.menuId}
            revision={route.params.revision ?? null}
            drawer={route.params.drawer ?? null}
        />
    );
};

/** The settings route's scope param; the view selects that scope after the load (A21). */
const NavigationSettingsRoute = () => {
    const { route } = useRoute(Routes.Settings);
    return <NavigationSettingsView scope={route.params.scope ?? null} />;
};

export const NavigationMenusRoutes = () => {
    const { getLink } = useRouter();

    return (
        <AdminConfig>
            <HasPermission any={["menu", "settings"]}>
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
            </HasPermission>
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
                            <MenuEditorRoute />
                        </AdminLayout>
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
                            <NavigationSettingsRoute />
                        </AdminLayout>
                    }
                />
                <Menu
                    name="navigation.settings"
                    parent="navigation"
                    element={
                        <Menu.Link text="Settings" to={getLink(Routes.Settings)} pinnable={true} />
                    }
                />
            </HasPermission>
        </AdminConfig>
    );
};
