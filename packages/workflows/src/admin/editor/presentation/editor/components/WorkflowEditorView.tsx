import React from "react";
import { useEffect } from "react";
import { useRef } from "react";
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
    breadcrumbName: string;
    route?: Route<any>;
    initialModelId?: string;
}

export const WorkflowEditorView = createReactiveComponent(function WorkflowEditorView(
    props: WorkflowEditorViewProps
) {
    const { app } = props;
    const { presenter } = useFeature(WorkflowEditorPresenterFeature);
    const { presenter: panel } = useFeature(ModelPanelPresenterFeature);
    const initialModelId = useRef(props.initialModelId).current;

    useEffect(() => {
        void presenter.init({ app, initialModelId });
        return () => {
            presenter.dispose();
        };
    }, [presenter, app, initialModelId]);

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
                drawer={<StepDrawer stepId={vm.openStepId} />}
            />
        </>
    );
});
