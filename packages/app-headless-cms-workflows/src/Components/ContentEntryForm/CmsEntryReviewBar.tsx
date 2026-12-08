import React from "react";
import { useMemo } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import type { ReviewBarPrimaryAction } from "@webiny/app-workflows/review/presentation/targetReview/components/ReviewBarPrimaryAction.js";
import { EditorReviewBar } from "@webiny/app-workflows/review/editor/components/EditorReviewBar.js";
import { ContentEntryFormContent } from "@webiny/app-headless-cms/presentation/contentEntries/views/layout/index.js";
import { useContentEntryFormPresenter } from "@webiny/app-headless-cms/presentation/contentEntries/form/useContentEntryFormPresenter.js";
import { useCmsEntryReview } from "~/features/editorReview/useCmsEntryReview.js";
import { Routes } from "~/routes.js";
import { isReviewableModel } from "~/utils/isReviewableModel.js";
import { useCreateNewRevision } from "./useCreateNewRevision.js";
import { getModelFieldLabels } from "./getModelFieldLabels.js";

export const CmsEntryReviewBar = ContentEntryFormContent.createDecorator(Original => {
    return createReactiveComponent(function CmsEntryReviewBarDecorator(props) {
        const formPresenter = useContentEntryFormPresenter();
        const session = useCmsEntryReview();
        const { entry, model } = formPresenter.vm;
        const hasEntry = entry !== null && isReviewableModel(model);
        const showsBar = hasEntry && session.presenter.vm.status !== "noWorkflow";
        const newRevision = useCreateNewRevision();
        const fieldLabels = useMemo(() => getModelFieldLabels(model), [model]);

        if (!showsBar) {
            return <Original {...props} />;
        }

        let primaryAction: ReviewBarPrimaryAction | undefined;
        if (newRevision.available) {
            primaryAction = {
                label: "New revision",
                onClick: newRevision.create,
                disabled: newRevision.disabled
            };
        }

        /*
         * The bar sits in the form's column: the same centring, top padding and width as the
         * form card (`ContentEntryFormContent`), with the bar's own bottom padding as the gap above the form card.
         */
        return (
            <>
                <div className={"flex justify-center pt-xl pb-md"}>
                    <div style={{ width: props.width }}>
                        <EditorReviewBar
                            session={session}
                            reviewsRoute={Routes.ContentEntries.ContentReviews}
                            fieldLabels={fieldLabels}
                            contentTypeLabel={model.name}
                            primaryAction={primaryAction}
                        />
                    </div>
                </div>
                <Original {...props} className={"pt-0"} />
            </>
        );
    });
});
