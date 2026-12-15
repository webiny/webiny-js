import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { useRoute } from "@webiny/app-admin";
import type { Route } from "@webiny/app/features/router/Route.js";
import type { WorkflowEditorAppAdapter } from "~/admin/editor/WorkflowEditorAppAdapter.js";
import { WorkflowEditorView } from "~/admin/editor/presentation/editor/components/WorkflowEditorView.js";

export interface WorkflowEditorRouteViewProps {
    route: Route<any>;
    app: WorkflowEditorAppAdapter;
    breadcrumbName: string;
}

export const WorkflowEditorRouteView = createReactiveComponent(
    (props: WorkflowEditorRouteViewProps) => {
        const { route: matched } = useRoute(props.route);
        const modelIdParam = matched?.params?.modelId;
        const initialModelId = typeof modelIdParam === "string" ? modelIdParam : undefined;

        return (
            <WorkflowEditorView
                app={props.app}
                route={props.route}
                breadcrumbName={props.breadcrumbName}
                initialModelId={initialModelId}
            />
        );
    }
);
