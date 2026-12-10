import React from "react";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { ReactComponent as SummaryIcon } from "@webiny/icons/auto_awesome.svg";
import { CompareModePanelActions } from "@webiny/app-headless-cms/exports/admin/cms/entry/editor.js";
import { useContentEntryFormPresenter } from "@webiny/app-headless-cms/exports/admin/cms/entry/editor.js";
import type { CompareModePanelActionsProps } from "@webiny/app-headless-cms/exports/admin/cms/entry/editor.js";
import { CmsCompareEntryRevisionsPresentationFeature } from "./feature.js";

/**
 * Adds "Summarise changes" to the compare panel of the entry editor. It runs the AI revision
 * comparison for the two revisions the panel compares, and shows the result in its dialog.
 *
 * The AI compares the saved revisions. The panel also shows unsaved edits, so while the form has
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

        let note: React.ReactNode = null;
        if (unsaved) {
            note = (
                <Text size={"sm"} className={"text-neutral-muted"}>
                    Save the entry to summarise its unsaved changes.
                </Text>
            );
        }

        return (
            <>
                <Original {...props} />
                <div className={"flex flex-col items-start gap-xs"}>
                    <Button
                        variant={"secondary"}
                        size={"sm"}
                        icon={<SummaryIcon />}
                        text={"Summarise changes"}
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
                    {note}
                </div>
            </>
        );
    });
});
