import React from "react";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "~/presentation/createReactiveComponent.js";
import { ProjectStatusPresenterFeature } from "../feature.js";
import { ProjectStatusScreen } from "./ProjectStatusScreen.js";

export interface ProjectStatusGateProps {
    children: React.ReactNode;
}

// Renders the app, or a full-screen notice once the API refuses a request because of the project's status.
export const ProjectStatusGate = createReactiveComponent(({ children }: ProjectStatusGateProps) => {
    const { presenter } = useFeature(ProjectStatusPresenterFeature);
    const { screen } = presenter.vm;

    if (screen) {
        return <ProjectStatusScreen screen={screen} />;
    }

    return <>{children}</>;
});
