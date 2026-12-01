import React from "react";
import Helmet from "react-helmet";
import { AdminConfig } from "@webiny/app-admin";
import { AdminLayout } from "@webiny/app-admin";
import { useRouter } from "@webiny/app-admin";
import { useWorkflowsPermission } from "~/presentation/permissions/useWorkflowsPermission.js";
import { ForcePublishPage } from "~/settings/presentation/forcePublishPage/components/ForcePublishPage.js";
import { ForcePublishRoute } from "~/settings/routes.js";

/*
 * The Force publish route and its Settings menu entry. The `Workflows` group is registered by
 * `ExclusionsSettings`; this adds its item to it. Without the workflows `editor` permission the
 * page shows the no-access view and the item stays hidden; the server keeps its own checks.
 */
export const ForcePublishSettings = () => {
    const router = useRouter();
    const permission = useWorkflowsPermission();
    const { Menu } = AdminConfig;

    let menu: React.ReactNode = null;
    if (permission.editor) {
        const link = router.getLink(ForcePublishRoute);
        menu = (
            <Menu
                name="settings.workflows.forcePublish"
                parent="settings.workflows"
                pinnable={true}
                element={
                    <Menu.Link
                        text="Force publish"
                        to={link}
                        pinnable={true}
                        badge={<Menu.Link.Badge text="BETA" />}
                    />
                }
            />
        );
    }

    return (
        <AdminConfig>
            <AdminConfig.Route
                route={ForcePublishRoute}
                element={
                    <AdminLayout>
                        <Helmet>
                            <title>Force publish</title>
                        </Helmet>
                        <AdminConfig.Breadcrumb name="settings" label="Settings" />
                        <AdminConfig.Breadcrumb name="settings.workflows" label="Workflows" />
                        <AdminConfig.Breadcrumb
                            name="settings.workflows.forcePublish"
                            label="Force publish"
                        />
                        <ForcePublishPage />
                    </AdminLayout>
                }
            />
            {menu}
        </AdminConfig>
    );
};
