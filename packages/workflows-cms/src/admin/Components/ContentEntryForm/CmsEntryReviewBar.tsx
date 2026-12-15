import React from "react";
import { useMemo } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { EditorReviewBar } from "@webiny/workflows/admin/review/editor/components/EditorReviewBar.js";
import { ContentEntryFormContent } from "@webiny/app-headless-cms/presentation/contentEntries/views/layout/index.js";
import { useContentEntryFormPresenter } from "@webiny/app-headless-cms/presentation/contentEntries/form/useContentEntryFormPresenter.js";
import { useCmsEntryReview } from "~/admin/features/editorReview/useCmsEntryReview.js";
import { Routes } from "~/admin/routes.js";
import { ReviewableModel } from "~/admin/utils/ReviewableModel.js";
import { ModelFieldLabels } from "~/admin/Components/ContentEntryForm/ModelFieldLabels.js";

export const CmsEntryReviewBar = ContentEntryFormContent.createDecorator(Original => {
    return createReactiveComponent(function CmsEntryReviewBarDecorator(props) {
        const formPresenter = useContentEntryFormPresenter();
        const session = useCmsEntryReview();
        const { entry, model } = formPresenter.vm;
        const hasEntry = entry !== null && ReviewableModel.from(model).isReviewable();
        const showsBar = hasEntry && session.presenter.vm.status !== "noWorkflow";
        const fieldLabels = useMemo(() => ModelFieldLabels.from(model), [model]);

        if (!showsBar) {
            return <Original {...props} />;
        }

        // The bar spans the full width above the form; the form keeps its own top padding.
        return (
            <>
                <EditorReviewBar
                    session={session}
                    reviewsRoute={Routes.ContentEntries.ContentReviews}
                    fieldLabels={fieldLabels}
                    contentTypeLabel={model.name}
                />
                <Original {...props} />
            </>
        );
    });
});
