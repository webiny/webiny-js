import React from "react";
import { useRegisterFeaturesOnce } from "~/admin/components/useRegisterFeaturesOnce.js";
import { WorkflowEditorPresenterFeature } from "~/admin/editor/presentation/editor/feature.js";
import { EditorOptionsPresenterFeature } from "~/admin/editor/presentation/editorOptions/feature.js";
import { ModelPanelPresenterFeature } from "~/admin/editor/presentation/modelPanel/feature.js";
import { ReferenceOptionsPresenterFeature } from "~/admin/editor/presentation/referenceOptions/feature.js";
import { StepDrawerPresenterFeature } from "~/admin/editor/presentation/stepDrawer/feature.js";
import { WorkflowEditorRouteView } from "./WorkflowEditorRouteView.js";
import type { WorkflowEditorRouteViewProps } from "./WorkflowEditorRouteView.js";

const features = [
    ModelPanelPresenterFeature,
    EditorOptionsPresenterFeature,
    ReferenceOptionsPresenterFeature,
    WorkflowEditorPresenterFeature,
    StepDrawerPresenterFeature
];

const WorkflowEditorScreen = (props: WorkflowEditorRouteViewProps) => {
    useRegisterFeaturesOnce(features);

    return <WorkflowEditorRouteView {...props} />;
};

export default WorkflowEditorScreen;
