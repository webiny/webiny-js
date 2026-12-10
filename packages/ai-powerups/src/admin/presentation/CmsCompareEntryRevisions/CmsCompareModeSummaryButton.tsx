import React from "react";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { ReactComponent as SummaryIcon } from "@webiny/icons/auto_awesome.svg";
import {
    CompareModePanelActions,
    useContentEntryFormPresenter
} from "@webiny/app-headless-cms/exports/admin/cms/entry/editor.js";
import type { CompareModePanelActionsProps } from "@webiny/app-headless-cms/exports/admin/cms/entry/editor.js";
import { CmsCompareEntryRevisionsPresentationFeature } from "./feature.js";

/**
 * Adds "Summarise changes" to the compare panel of the entry editor. It runs the AI revision
 * comparison for the two revisions the panel compares, and shows the result in its dialog.
 */
export const CmsCompareModeSummaryButton = CompareModePanelActions.createDecorator(Original => {
    return createReactiveComponent(function CompareModeSummaryButton(
        props: CompareModePanelActionsProps
    ) {
        const formPresenter = useContentEntryFormPresenter();
        const { presenter } = useFeature(CmsCompareEntryRevisionsPresentationFeature);
        const modelId = formPresenter.vm.model.modelId;

        return (
            <>
                <Original {...props} />
                <div>
                    <Button
                        variant={"secondary"}
                        size={"sm"}
                        icon={<SummaryIcon />}
                        text={"Summarise changes"}
                        disabled={presenter.vm.comparing}
                        onClick={() =>
                            presenter.compareRevisions(
                                modelId,
                                props.baselineRevisionId,
                                props.currentRevisionId
                            )
                        }
                        data-testid={"cms.compare-panel.summarise"}
                    />
                </div>
            </>
        );
    });
});
