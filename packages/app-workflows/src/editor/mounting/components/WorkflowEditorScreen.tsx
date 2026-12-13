import React from "react";
import { useRegisterFeaturesOnce } from "~/components/useRegisterFeaturesOnce.js";
import { WorkflowEditorPresenterFeature } from "~/editor/presentation/editor/feature.js";
import { StepDrawerPresenterFeature } from "~/editor/presentation/stepDrawer/feature.js";
import { WorkflowEditorConfig } from "~/editor/WorkflowEditorConfig.js";
import { WorkflowEditorRouteView } from "./WorkflowEditorRouteView.js";
import type { WorkflowEditorRouteViewProps } from "./WorkflowEditorRouteView.js";

const features = [WorkflowEditorPresenterFeature, StepDrawerPresenterFeature];

// The screen behind the lazy chunk; it registers the editor features before the view resolves them.
const WorkflowEditorScreen = (props: WorkflowEditorRouteViewProps) => {
    useRegisterFeaturesOnce(features);

    return (
        <>
            <WorkflowEditorConfig />
            <WorkflowEditorRouteView {...props} />
        </>
    );
};

export default WorkflowEditorScreen;
