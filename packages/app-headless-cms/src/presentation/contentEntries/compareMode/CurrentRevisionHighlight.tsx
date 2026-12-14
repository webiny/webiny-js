import React from "react";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { CompareModeFeature } from "./feature.js";
import { CompareHighlightProvider } from "./CompareHighlightProvider.js";
import { baselineLabel } from "./revisionLabel.js";

/** Marks the fields of the open revision that differ from the baseline, while compare mode is on. */
export const CurrentRevisionHighlight = createReactiveComponent(
    ({ children }: { children: React.ReactNode }) => {
        const { presenter } = useFeature(CompareModeFeature);
        const { vm } = presenter;
        return (
            <CompareHighlightProvider
                diff={vm.diff}
                side={"current"}
                activePath={vm.activePath}
                changedOnly={vm.changedOnly}
                baselineLabel={baselineLabel(vm)}
            >
                {/* `CompareView` finds the form's scroll container from here. */}
                <div data-compare-form={"current"}>{children}</div>
            </CompareHighlightProvider>
        );
    }
);
