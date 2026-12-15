import { useEffect } from "react";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { useRoute } from "@webiny/app-admin";
import type { Route } from "@webiny/app/features/router/Route.js";
import { ModelPanelPresenterFeature } from "~/admin/editor/presentation/modelPanel/feature.js";

export interface WorkflowEditorModelRouteSyncProps {
    route: Route<any>;
}

/*
 * Keeps the open model in the route's `?modelId=` so a model's workflow can be shared. It replaces
 * the URL instead of pushing, so Back leaves the page. The open model only changes when a switch
 * happened (a cancelled or blocked switch leaves it as it was), and the first model the editor
 * opens by default is written as well.
 */
export const WorkflowEditorModelRouteSync = createReactiveComponent(
    (props: WorkflowEditorModelRouteSyncProps) => {
        const { route: matched, replaceRouteParams } = useRoute(props.route);
        const { presenter } = useFeature(ModelPanelPresenterFeature);

        const activeRow = presenter.vm.rows.find(row => row.active);
        let activeModelId: string | undefined;
        if (activeRow) {
            activeModelId = activeRow.modelId;
        }
        const urlModelId = matched?.params?.modelId;

        // Fires only when the open model changes, not when the URL param does.
        useEffect(() => {
            if (activeModelId === undefined || activeModelId === urlModelId) {
                return;
            }
            replaceRouteParams((params: Record<string, unknown>) => {
                return { ...params, modelId: activeModelId };
            });
            // oxlint-disable-next-line react-hooks/exhaustive-deps
        }, [activeModelId]);

        return null;
    }
);
