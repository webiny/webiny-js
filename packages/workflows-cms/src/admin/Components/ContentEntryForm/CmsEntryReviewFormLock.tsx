import React from "react";
import { useEffect } from "react";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { ContentEntryForm } from "@webiny/app-headless-cms/presentation/contentEntries/views/layout/index.js";
import { useContentEntryFormPresenter } from "@webiny/app-headless-cms/presentation/contentEntries/form/useContentEntryFormPresenter.js";
import { useCmsEntryReview } from "~/admin/features/editorReview/useCmsEntryReview.js";
import { CmsEntryFormFieldLockFeature } from "~/admin/features/formFieldLock/feature.js";
import { ReviewableModel } from "~/admin/utils/ReviewableModel.js";
import { FormLock } from "~/admin/Components/ContentEntryForm/CmsEntryFormLock.js";

export const CmsEntryReviewFormLock = ContentEntryForm.createDecorator(Original => {
    return createReactiveComponent(function CmsEntryReviewFormLockDecorator() {
        const formPresenter = useContentEntryFormPresenter();
        const session = useCmsEntryReview();
        const { entry, model } = formPresenter.vm;
        const isReviewed = entry !== null && ReviewableModel.from(model).isReviewable();
        const isLocked = isReviewed && !session.presenter.vm.allowsEditing;
        const { fieldLock } = useFeature(CmsEntryFormFieldLockFeature);

        useEffect(() => {
            fieldLock.setLocked(isLocked);
        }, [fieldLock, isLocked]);

        useEffect(() => {
            return () => {
                fieldLock.setLocked(false);
            };
        }, [fieldLock]);

        return (
            <FormLock isLocked={isLocked}>
                <Original />
            </FormLock>
        );
    });
});
