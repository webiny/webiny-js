import React from "react";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { CompareModeFeature } from "./feature.js";
import { CompareHighlightProvider } from "./CompareHighlightProvider.js";

/** Marks the fields of the open revision that differ from the baseline, while compare mode is on. */
export const CurrentRevisionHighlight = createReactiveComponent(
    ({ children }: { children: React.ReactNode }) => {
        const { presenter } = useFeature(CompareModeFeature);
        return (
            <CompareHighlightProvider
                diff={presenter.vm.diff}
                side={"current"}
                activePath={presenter.vm.activePath}
            >
                {children}
            </CompareHighlightProvider>
        );
    }
);
