import React from "react";
import { useRegisterFeaturesOnce } from "~/admin/components/useRegisterFeaturesOnce.js";
import { WorkflowEditorPresenterFeature } from "~/admin/editor/presentation/editor/feature.js";
import { StepDrawerPresenterFeature } from "~/admin/editor/presentation/stepDrawer/feature.js";
import { WorkflowEditorRouteView } from "./WorkflowEditorRouteView.js";
import type { WorkflowEditorRouteViewProps } from "./WorkflowEditorRouteView.js";

const features = [WorkflowEditorPresenterFeature, StepDrawerPresenterFeature];

// The screen behind the lazy chunk; it registers the editor features before the view resolves them.
const WorkflowEditorScreen = (props: WorkflowEditorRouteViewProps) => {
    useRegisterFeaturesOnce(features);

    return <WorkflowEditorRouteView {...props} />;
};

export default WorkflowEditorScreen;
