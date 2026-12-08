import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { useRoute } from "@webiny/app-admin";
import type { Route } from "@webiny/app/features/router/Route.js";
import type { WorkflowEditorAppAdapter } from "~/editor/WorkflowEditorAppAdapter.js";
import { WorkflowEditorModelRouteSync } from "./WorkflowEditorModelRouteSync.js";
import { WorkflowEditorView } from "~/editor/presentation/editor/components/WorkflowEditorView.js";

export interface WorkflowEditorRouteViewProps {
    route: Route<any>;
    app: WorkflowEditorAppAdapter;
    breadcrumbName: string;
}

/*
 * Reads the optional `?modelId=` of the route (a URL without it reads as none) and opens that model first, then keeps the open model in it. It lives inside the route element because the router keeps
 * the element it was registered with, so a prop of `WorkflowEditorRoute` would never reach it.
 */
export const WorkflowEditorRouteView = createReactiveComponent(
    (props: WorkflowEditorRouteViewProps) => {
        const { route: matched } = useRoute(props.route);
        const modelIdParam = matched?.params?.modelId;
        const initialModelId = typeof modelIdParam === "string" ? modelIdParam : undefined;

        return (
            <>
                <WorkflowEditorModelRouteSync route={props.route} />
                <WorkflowEditorView
                    app={props.app}
                    breadcrumbName={props.breadcrumbName}
                    initialModelId={initialModelId}
                />
            </>
        );
    }
);
