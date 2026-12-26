import React from "react";
import { AdminConfig } from "@webiny/app-admin";
import { AdminLayout } from "@webiny/app-admin";
import { useRouter } from "@webiny/app-admin";
import { ReactComponent as ConnectedAppsIcon } from "@webiny/icons/apps.svg";
import { Routes } from "~/admin/routes.js";
import { OAUTH_PERMISSIONS_SCHEMA } from "~/admin/permissions.js";
import { ConnectedAppsScreen } from "./connectedApps/ConnectedAppsScreen.js";
import { HasPermission } from "./security/HasPermission.js";
import { TenantConnectionsScreen } from "./tenantConnections/TenantConnectionsScreen.js";

const { Menu, Route, Security } = AdminConfig;

/**
 * Connected apps: every user's own page in the user menu, and the tenant's page in Settings for
 * whoever holds `oauth.connection`. Part of the OAuth server, so not behind the AI Power-Ups licence.
 */
export const ConnectedAppsRoutes = () => {
    const { getLink } = useRouter();

    return (
        <AdminConfig>
            <Route
                route={Routes.ConnectedApps}
                element={
                    <AdminLayout title={"Connected apps"}>
                        <AdminConfig.Breadcrumb name={"connectedApps"} label={"Connected apps"} />
                        <ConnectedAppsScreen />
                    </AdminLayout>
                }
            />
            <Menu.User
                name={"oauth.connectedApps"}
                before={"signOut"}
                element={
                    <Menu.User.Link
                        text={"Connected apps"}
                        to={getLink(Routes.ConnectedApps)}
                        icon={
                            <Menu.User.Item.Icon
                                element={<ConnectedAppsIcon />}
                                label={"Connected apps"}
                            />
                        }
                    />
                }
            />

            <HasPermission entity={"connection"}>
                <Route
                    route={Routes.TenantConnections}
                    element={
                        <AdminLayout title={"Connected apps"}>
                            <AdminConfig.Breadcrumb
                                name={"access-management"}
                                label={"Access Management"}
                            />
                            <AdminConfig.Breadcrumb
                                name={"oauth.connections"}
                                label={"Connected apps"}
                            />
                            <TenantConnectionsScreen />
                        </AdminLayout>
                    }
                />
                <Menu
                    name={"oauth.connections"}
                    parent={"settings.security"}
                    element={
                        <Menu.Link text={"Connected apps"} to={getLink(Routes.TenantConnections)} />
                    }
                />
            </HasPermission>

            <Security.Permissions
                name={"oauth"}
                title={"Connected apps"}
                description={"Manage the apps users connected with a Webiny login."}
                icon={<ConnectedAppsIcon />}
                schema={OAUTH_PERMISSIONS_SCHEMA}
            />
        </AdminConfig>
    );
};
