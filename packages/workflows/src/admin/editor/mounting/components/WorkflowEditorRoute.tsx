import React, { lazy, Suspense } from "react";
import Helmet from "react-helmet";
import { AdminConfig } from "@webiny/app-admin";
import { AdminLayout } from "@webiny/app-admin";
import { OverlayLoader } from "@webiny/admin-ui";
import type { Route } from "@webiny/app/features/router/Route.js";
import type { WorkflowEditorAppAdapter } from "~/admin/editor/WorkflowEditorAppAdapter.js";
import { EditorNoPermission } from "~/admin/editor/presentation/editor/components/EditorNoPermission.js";
import { useWorkflowsPermission } from "~/admin/presentation/permissions/useWorkflowsPermission.js";

const WorkflowEditorScreen = lazy(
    () => import(/* webpackChunkName: "workflow-editor" */ "./WorkflowEditorScreen.js")
);

export interface WorkflowEditorRouteProps {
    route: Route<any>;
    appBreadcrumbName: string;
    appBreadcrumbLabel: string;
    breadcrumbName: string;
    app: WorkflowEditorAppAdapter;
}

/*
 * One workflow editor route per app over the shared view (R202). The route is always registered
 * (the app packages mount it only with the flag on); without the workflows `editor` permission it
 * shows the no-access view and the editor view is not mounted, so no editor query runs (R331,
 * D162). The server keeps its own checks.
 */
export const WorkflowEditorRoute = (props: WorkflowEditorRouteProps) => {
    const permission = useWorkflowsPermission();

    let content: React.ReactNode = <EditorNoPermission />;
    if (permission.editor) {
        content = (
            <Suspense fallback={<OverlayLoader />}>
                <WorkflowEditorScreen
                    route={props.route}
                    app={props.app}
                    breadcrumbName={props.breadcrumbName}
                />
            </Suspense>
        );
    }

    return (
        <AdminConfig>
            <AdminConfig.Route
                route={props.route}
                element={
                    <AdminLayout>
                        <Helmet>
                            <title>Workflows</title>
                        </Helmet>
                        <AdminConfig.Breadcrumb
                            name={props.appBreadcrumbName}
                            label={props.appBreadcrumbLabel}
                        />
                        <AdminConfig.Breadcrumb name={props.breadcrumbName} label="Workflows" />
                        {content}
                    </AdminLayout>
                }
            />
        </AdminConfig>
    );
};
