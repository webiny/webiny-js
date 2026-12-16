import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { useNamedConfirmationDialog } from "@webiny/app-admin";
import { PublishEntryConfirmDialog } from "@webiny/app-headless-cms/exports/admin/cms.js";
import type { CmsContentEntry } from "@webiny/app-headless-cms-common/types/index.js";
import { FORCE_PUBLISH_ACTIVE_REVIEW_TEXT } from "@webiny/workflows/admin/review/publishingOverrides/forcePublishCopy.js";
import { FORCE_PUBLISH_NO_REVIEW_TEXT } from "@webiny/workflows/admin/review/publishingOverrides/forcePublishCopy.js";
import { ForcePublishNotice as ForcePublishNoticeAlert } from "@webiny/workflows/admin/review/publishingOverrides/components/ForcePublishNotice.js";
import { useCmsEntryReview } from "~/admin/features/editorReview/useCmsEntryReview.js";

const ForcePublishNotice = createReactiveComponent(() => {
    const { params } = useNamedConfirmationDialog<{ entry: CmsContentEntry }>();
    const review = useCmsEntryReview().presenter.vm;

    if (!review.isForcePublish || review.targetRevisionId !== params.entry?.id) {
        return null;
    }

    let text = FORCE_PUBLISH_ACTIVE_REVIEW_TEXT;
    if (review.reviewKind === "none") {
        text = FORCE_PUBLISH_NO_REVIEW_TEXT;
    }

    return <ForcePublishNoticeAlert text={text} />;
});

export const ForcePublishNoticeDecorator = PublishEntryConfirmDialog.createDecorator(Original => {
    return function PublishEntryConfirmDialogWithForcePublishNotice(props) {
        return (
            <Original
                {...props}
                intro={
                    <>
                        {props.intro}
                        <ForcePublishNotice />
                    </>
                }
            />
        );
    };
});
