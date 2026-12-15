import React from "react";
import { useEffect, useRef } from "react";
import { useFeature } from "@webiny/app";
import { AdminConfig } from "@webiny/app-admin";
import { createReactiveComponent } from "@webiny/app-admin";
import type { Route } from "@webiny/app/features/router/Route.js";
import { WorkflowEditorModelRouteSync } from "~/admin/editor/mounting/components/WorkflowEditorModelRouteSync.js";
import type { WorkflowEditorAppAdapter } from "~/admin/editor/WorkflowEditorAppAdapter.js";
import { WorkflowEditorPresenterFeature } from "~/admin/editor/presentation/editor/feature.js";
import { ModelPanelPresenterFeature } from "~/admin/editor/presentation/modelPanel/feature.js";
import { StepDrawer } from "~/admin/editor/presentation/stepDrawer/StepDrawer.js";
import { WorkflowEditorLayout } from "./WorkflowEditorLayout.js";

export interface WorkflowEditorViewProps {
    app: WorkflowEditorAppAdapter;
    // The route's breadcrumb name; the open model's crumb is registered under `<name>.model`.
    breadcrumbName: string;
    // The route whose `?modelId=` follows the open model; without it the URL is left alone.
    route?: Route<any>;
    // The model to open on the first load; later changes of it do not re-run `init`.
    initialModelId?: string;
}

/*
 * The shared editor view the CMS and WB packages mount. Only the app adapter arrives as a prop and
 * goes to `presenter.init`; the editor's use cases come through DI (R353).
 */
export const WorkflowEditorView = createReactiveComponent(function WorkflowEditorView(
    props: WorkflowEditorViewProps
) {
    const { app } = props;
    const { presenter } = useFeature(WorkflowEditorPresenterFeature);
    const { presenter: panel } = useFeature(ModelPanelPresenterFeature);
    const initialModelId = useRef(props.initialModelId).current;

    // The per-app mounting components pass a singleton: a new identity would re-run `init` and drop the draft.
    useEffect(() => {
        void presenter.init({ app, initialModelId });
        return () => {
            presenter.dispose();
        };
    }, [presenter, app, initialModelId]);

    // A model without a workflow has no flow yet, so its name comes from the open row first.
    const { vm } = presenter;
    const activeRow = panel.vm.rows.find(row => row.active);
    const modelName = activeRow ? activeRow.name : vm.flow.modelName;

    let modelBreadcrumb: React.ReactNode = null;
    if (modelName !== "") {
        modelBreadcrumb = (
            <AdminConfig.Breadcrumb name={`${props.breadcrumbName}.model`} label={modelName} />
        );
    }

    let modelRouteSync: React.ReactNode = null;
    if (props.route) {
        modelRouteSync = <WorkflowEditorModelRouteSync route={props.route} />;
    }

    return (
        <>
            {modelRouteSync}
            {modelBreadcrumb}
            <WorkflowEditorLayout
                presenter={presenter}
                app={app}
                drawer={<StepDrawer source={presenter} stepId={vm.openStepId} />}
            />
        </>
    );
});
