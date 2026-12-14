import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { InternalContentEntryEditorConfig } from "@webiny/app-headless-cms/admin/config/contentEntries/index.js";
import { IsModelPublishable } from "@webiny/app-headless-cms/admin/components/IsModelPublishable.js";
import { useContentEntryFormPresenter } from "@webiny/app-headless-cms/presentation/contentEntries/form/useContentEntryFormPresenter.js";
import { useCmsEntryReview } from "~/admin/features/editorReview/useCmsEntryReview.js";
import { useCreateNewRevision } from "./useCreateNewRevision.js";

const { Actions } = InternalContentEntryEditorConfig;

const NewRevisionButton = createReactiveComponent(() => {
    const { ButtonPrimary } = Actions.ButtonAction.useButtons();
    const formPresenter = useContentEntryFormPresenter();
    const session = useCmsEntryReview();
    const newRevision = useCreateNewRevision();
    const { reviewKind } = session.presenter.vm;

    // A finished review (approved, force published or rejected) locks the revision.
    const isFinished =
        reviewKind === "approved" || reviewKind === "overridden" || reviewKind === "rejected";

    // The base "New Revision" button shows when `canCreateNewRevision` is true; never show both.
    if (!isFinished || !newRevision.available || formPresenter.vm.canCreateNewRevision) {
        return null;
    }

    return (
        <ButtonPrimary
            disabled={newRevision.disabled}
            onAction={newRevision.create}
            data-testid={"cms.content-form.header.workflowNewRevision"}
        >
            {"New revision"}
        </ButtonPrimary>
    );
});

/*
 * A finished review locks the revision, so the base "New Revision" button (it needs
 * `canCreateNewRevision`, which the review rules turn off) is hidden. This shows a primary
 * "New revision" in the editor header instead, as the last header button where Publish would be.
 */
export const CmsEntryReviewNewRevisionButton = () => {
    return (
        <InternalContentEntryEditorConfig>
            <IsModelPublishable>
                <Actions.ButtonAction
                    after={"workflowBlockedActions"}
                    name={"workflowNewRevision"}
                    element={<NewRevisionButton />}
                />
            </IsModelPublishable>
        </InternalContentEntryEditorConfig>
    );
};
