import React from "react";
import { lazy } from "react";
import { Suspense } from "react";
import Helmet from "react-helmet";
import { AdminConfig } from "@webiny/app-admin";
import { AdminLayout } from "@webiny/app-admin";
import { OverlayLoader } from "@webiny/admin-ui";
import { useRouter } from "@webiny/app-admin";
import { useWorkflowsPermission } from "~/admin/presentation/permissions/useWorkflowsPermission.js";
import { ExclusionsRoute } from "~/admin/settings/routes.js";

const ExclusionsScreen = lazy(() => import("./ExclusionsScreen.js"));

export const ExclusionsSettings = () => {
    const router = useRouter();
    const permission = useWorkflowsPermission();
    const { Menu } = AdminConfig;

    let menu: React.ReactNode = null;
    if (permission.editor) {
        const link = router.getLink(ExclusionsRoute);
        menu = (
            <>
                <Menu
                    name="settings.workflows"
                    parent="settings"
                    element={<Menu.Group text="Workflows" collapsible={false} />}
                />
                <Menu
                    name="settings.workflows.exclusions"
                    parent="settings.workflows"
                    pinnable={true}
                    element={
                        <Menu.Link
                            text="Reviewer exclusions"
                            to={link}
                            pinnable={true}
                            badge={<Menu.Link.Badge text="BETA" />}
                        />
                    }
                />
            </>
        );
    }

    return (
        <AdminConfig>
            <AdminConfig.Route
                route={ExclusionsRoute}
                element={
                    <AdminLayout>
                        <Helmet>
                            <title>Reviewer exclusions</title>
                        </Helmet>
                        <AdminConfig.Breadcrumb name="settings" label="Settings" />
                        <AdminConfig.Breadcrumb name="settings.workflows" label="Workflows" />
                        <AdminConfig.Breadcrumb
                            name="settings.workflows.exclusions"
                            label="Reviewer exclusions"
                        />
                        <Suspense fallback={<OverlayLoader />}>
                            <ExclusionsScreen />
                        </Suspense>
                    </AdminLayout>
                }
            />
            {menu}
        </AdminConfig>
    );
};
