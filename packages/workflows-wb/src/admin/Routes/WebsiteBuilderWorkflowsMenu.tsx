import React from "react";
import { useFeature } from "@webiny/app";
import { WorkflowEditorMenu } from "@webiny/workflows/admin/editor/mounting/components/WorkflowEditorMenu.js";
import { WorkflowEditorRoute } from "@webiny/workflows/admin/editor/mounting/components/WorkflowEditorRoute.js";
import { WbWorkflowEditorMountingFeature } from "~/admin/features/editorMounting/feature.js";
import { Routes } from "~/admin/routes.js";

/*
 * Mounts the shared workflow editor route and menu item with the Website Builder adapter. Without
 * the workflows `editor` permission the menu item renders nothing and the route shows the
 * no-access view (D162, R331).
 */
export const WebsiteBuilderWorkflowsMenu = () => {
    const { app } = useFeature(WbWorkflowEditorMountingFeature);

    return (
        <>
            <WorkflowEditorRoute
                route={Routes.Pages.Workflows}
                appBreadcrumbName="wb"
                appBreadcrumbLabel="Website Builder"
                breadcrumbName="wb.workflows"
                app={app}
            />
            <WorkflowEditorMenu
                name="websiteBuilder.pages.workflows"
                parent="wb"
                route={Routes.Pages.Workflows}
            />
        </>
    );
};
