import React from "react";
import { createProvider } from "@webiny/app";
import { ProjectStatusGate } from "./components/ProjectStatusGate.js";

export const createProjectStatusProvider = () => {
    return createProvider(Original => {
        return function ProjectStatusProvider({ children }) {
            return (
                <ProjectStatusGate>
                    <Original>{children}</Original>
                </ProjectStatusGate>
            );
        };
    });
};
