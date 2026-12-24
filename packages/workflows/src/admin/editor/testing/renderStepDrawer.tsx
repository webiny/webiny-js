import React from "react";
import { render } from "@testing-library/react";
import { AdminUiProvider } from "@webiny/admin-ui";
import { DiContainerProvider } from "@webiny/app";
import { RuntimeConfigFeature } from "@webiny/app/features/runtimeConfig/feature.js";
import { DefaultRuntimeConfig } from "@webiny/app/features/runtimeConfig/RuntimeConfig.js";
import { StepDrawer } from "~/admin/editor/presentation/stepDrawer/StepDrawer.js";
import type { DrawerSetup } from "./drawerPresenterKit.js";

export const renderStepDrawer = (setup: DrawerSetup): ((stepId: string | null) => void) => {
    // `FormView` renders `DeveloperMode`, which reads `RuntimeConfig` from the container.
    RuntimeConfigFeature.register(setup.container, new DefaultRuntimeConfig({}));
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
