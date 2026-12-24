import React from "react";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { IconButton } from "@webiny/admin-ui";
import { ReactComponent as SummaryIcon } from "@webiny/icons/auto_awesome.svg";
import { CompareModePanelActions } from "@webiny/app-headless-cms/exports/admin/cms/entry/editor.js";
import { useContentEntryFormPresenter } from "@webiny/app-headless-cms/exports/admin/cms/entry/editor.js";
import type { CompareModePanelActionsProps } from "@webiny/app-headless-cms/exports/admin/cms/entry/editor.js";
import { CmsCompareEntryRevisionsPresentationFeature } from "./feature.js";

/**
 * Adds "Summarise changes" to the compare toolbar of the entry editor. It runs the AI revision
 * comparison for the two revisions compare mode shows, and shows the result in its dialog.
 *
 * The AI compares the saved revisions. Compare mode also shows unsaved edits, so while the form has
 * some, the button waits for a save rather than summarise something other than what is marked.
 */
export const CmsCompareModeSummaryButton = CompareModePanelActions.createDecorator(Original => {
    return createReactiveComponent(function CompareModeSummaryButton(
        props: CompareModePanelActionsProps
    ) {
        const formPresenter = useContentEntryFormPresenter();
        const { presenter } = useFeature(CmsCompareEntryRevisionsPresentationFeature);
        const modelId = formPresenter.vm.model.modelId;
        const unsaved = formPresenter.vm.isDirty;

        const label = unsaved
            ? "Save the entry to summarise its unsaved changes"
            : "Summarise changes";

        return (
            <>
                <Original {...props} />
                <IconButton
                    variant={"ghost"}
                    size={"sm"}
                    icon={<SummaryIcon />}
                    aria-label={label}
                    title={label}
                    disabled={presenter.vm.comparing || unsaved}
                    onClick={() =>
                        presenter.compareRevisions(
                            modelId,
                            props.baselineRevisionId,
                            props.currentRevisionId
                        )
                    }
                    data-testid={"cms.compare-panel.summarise"}
                />
            </>
        );
    });
});
