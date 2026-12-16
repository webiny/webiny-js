import React from "react";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { ReactComponent as PreviewIcon } from "@webiny/icons/visibility.svg";
import { useContentEntryFormPresenter } from "~/presentation/contentEntries/form/useContentEntryFormPresenter.js";
import { CompareModeFeature } from "~/presentation/contentEntries/compareMode/feature.js";
import { RailButton } from "~/presentation/contentEntries/sidebar/RailButton.js";
import { hasLivePreview } from "./hasLivePreview.js";
import { usePreviewPanesPresenter } from "./panes/usePreviewPanesPresenter.js";

/**
 * Opens and closes the live preview's pane, from the sidebar's rail. The preview has a full-height
 * pane of its own beside the form, so opening the sidebar's panels does not close it.
 */
export const PreviewSidebarButton = createReactiveComponent(() => {
    const presenter = useContentEntryFormPresenter();
    const panes = usePreviewPanesPresenter();
    const { presenter: compareMode } = useFeature(CompareModeFeature);

    if (!hasLivePreview(presenter.vm.model)) {
        return null;
    }

    // Compare mode takes the preview's width, so the preview counts as closed while it is on.
    const open = panes.vm.previewOpen && !compareMode.vm.enabled;

    return (
        <RailButton
            icon={<PreviewIcon />}
            label={"Preview"}
            active={open}
            onClick={() => {
                if (open) {
                    panes.collapse("preview");
                    return;
                }
                // Opening the preview ends compare mode.
                compareMode.disable();
                panes.open("preview");
            }}
        />
    );
});
