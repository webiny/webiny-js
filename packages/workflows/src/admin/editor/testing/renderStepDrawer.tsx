import React from "react";
import { render } from "@testing-library/react";
import { AdminUiProvider } from "@webiny/admin-ui";
import { DiContainerProvider } from "@webiny/app";
import { StepDrawer } from "~/admin/editor/presentation/stepDrawer/StepDrawer.js";
import type { DrawerSetup } from "./drawerPresenterKit.js";

// Renders the step drawer over the setup's container; the returned function opens it for a step id (null closes).
export const renderStepDrawer = (setup: DrawerSetup): ((stepId: string | null) => void) => {
    const wrap = (stepId: string | null) => {
        return (
            <AdminUiProvider>
                <DiContainerProvider container={setup.container}>
                    <StepDrawer stepId={stepId} />
                </DiContainerProvider>
            </AdminUiProvider>
        );
    };
    const view = render(wrap(null));
    return stepId => {
        view.rerender(wrap(stepId));
    };
};
