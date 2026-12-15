import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { InternalContentEntryEditorConfig } from "@webiny/app-headless-cms/admin/config/contentEntries/index.js";
import { IsModelPublishable } from "@webiny/app-headless-cms/admin/components/IsModelPublishable.js";
import { usePermission } from "@webiny/app-headless-cms/admin/hooks/usePermission.js";
import { useContentEntryFormPresenter } from "@webiny/app-headless-cms/presentation/contentEntries/form/useContentEntryFormPresenter.js";
import { ReviewTooltip } from "@webiny/workflows/admin/review/presentation/targetReview/components/ReviewTooltip.js";
import { useCmsEntryReview } from "~/admin/features/editorReview/useCmsEntryReview.js";
import { ReviewableModel } from "~/admin/utils/ReviewableModel.js";

const { Actions } = InternalContentEntryEditorConfig;

const BlockedActions = createReactiveComponent(() => {
    const { ButtonPrimary, ButtonSecondary } = Actions.ButtonAction.useButtons();
    const formPresenter = useContentEntryFormPresenter();
    const session = useCmsEntryReview();
    const { canPublish } = usePermission();
    const { entry, model, canSave, canPublish: canPublishNow } = formPresenter.vm;
    const review = session.presenter.vm;

    if (
        entry === null ||
        !ReviewableModel.from(model).isReviewable() ||
        review.publishDisabledReason === null
    ) {
        return null;
    }

    const isStatusUnknown = review.status === "loading" || review.status === "failed";
    const showSave = isStatusUnknown && !canSave;
    const isPublishable = entry.meta.status !== "published" && canPublish("cms.contentEntry");
    const showPublish = isPublishable && !canPublishNow;

    if (!showSave && !showPublish) {
        return null;
    }

    return (
        <ReviewTooltip presenter={session.presenter}>
            {describedBy => (
                <span className={"flex items-center gap-sm"}>
                    {showSave && (
                        <ButtonSecondary
                            aria-disabled={true}
                            aria-describedby={describedBy}
                            onAction={() => {}}
                        >
                            {"Save"}
                        </ButtonSecondary>
                    )}
                    {showPublish && (
                        <ButtonPrimary
                            aria-disabled={true}
                            aria-describedby={describedBy}
                            onAction={() => {}}
                        >
                            {"Publish"}
                        </ButtonPrimary>
                    )}
                </span>
            )}
        </ReviewTooltip>
    );
});

export const CmsEntryReviewBlockedActions = () => {
    return (
        <InternalContentEntryEditorConfig>
            <IsModelPublishable>
                <Actions.ButtonAction
                    after={"publishOnly"}
                    name={"workflowBlockedActions"}
                    element={<BlockedActions />}
                />
            </IsModelPublishable>
        </InternalContentEntryEditorConfig>
    );
};
