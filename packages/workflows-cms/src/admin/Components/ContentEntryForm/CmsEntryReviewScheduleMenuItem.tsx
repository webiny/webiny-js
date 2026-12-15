import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { ContentEntryEditorConfig } from "@webiny/app-headless-cms/admin/config/contentEntries/index.js";
import { useContentEntryFormPresenter } from "@webiny/app-headless-cms/presentation/contentEntries/form/useContentEntryFormPresenter.js";
import { useCmsEntryReview } from "~/admin/features/editorReview/useCmsEntryReview.js";
import { ReviewableModel } from "~/admin/utils/ReviewableModel.js";

const { Actions } = ContentEntryEditorConfig;
const { MenuItemAction } = Actions;

interface ReviewGatedMenuItemProps {
    children: React.ReactElement;
}

const ReviewGatedMenuItem = createReactiveComponent((props: ReviewGatedMenuItemProps) => {
    const formPresenter = useContentEntryFormPresenter();
    const session = useCmsEntryReview();
    const { entry, model } = formPresenter.vm;
    const isReviewed = entry !== null && ReviewableModel.from(model).isReviewable();
    const schedulesPublish = entry?.meta.status !== "published";

    if (isReviewed && schedulesPublish && !session.presenter.vm.allowsScheduling) {
        return null;
    }

    return props.children;
});

export const CmsEntryReviewScheduleMenuItem = MenuItemAction.createDecorator(Original => {
    return function CmsEntryReviewScheduleMenuItemDecorator(props) {
        if (props.name !== "schedule") {
            return <Original {...props} />;
        }

        return (
            <Original
                {...props}
                element={<ReviewGatedMenuItem>{props.element}</ReviewGatedMenuItem>}
            />
        );
    };
});
