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

    const isFinished =
        reviewKind === "approved" || reviewKind === "overridden" || reviewKind === "rejected";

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
