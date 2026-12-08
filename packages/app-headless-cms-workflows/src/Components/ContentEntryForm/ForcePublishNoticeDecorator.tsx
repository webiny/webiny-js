import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { useNamedConfirmationDialog } from "@webiny/app-admin";
import { PublishEntryConfirmDialog } from "@webiny/app-headless-cms/exports/admin/cms.js";
import type { CmsContentEntry } from "@webiny/app-headless-cms-common/types/index.js";
import { FORCE_PUBLISH_ACTIVE_REVIEW_TEXT } from "@webiny/app-workflows/review/publishingOverrides/forcePublishCopy.js";
import { FORCE_PUBLISH_NO_REVIEW_TEXT } from "@webiny/app-workflows/review/publishingOverrides/forcePublishCopy.js";
import { ForcePublishNotice as ForcePublishNoticeAlert } from "@webiny/app-workflows/review/publishingOverrides/components/ForcePublishNotice.js";
import { useCmsEntryReview } from "~/features/editorReview/useCmsEntryReview.js";

const ForcePublishNotice = createReactiveComponent(() => {
    const { params } = useNamedConfirmationDialog<{ entry: CmsContentEntry }>();
    const review = useCmsEntryReview().presenter.vm;

    // The dialog also opens from a list row; the notice is for the editor's own revision only.
    if (!review.isForcePublish || review.targetRevisionId !== params.entry?.id) {
        return null;
    }

    const text =
        review.reviewKind === "none"
            ? FORCE_PUBLISH_NO_REVIEW_TEXT
            : FORCE_PUBLISH_ACTIVE_REVIEW_TEXT;

    return <ForcePublishNoticeAlert text={text} />;
});

/*
 * Decorates the "Publish entry" dialog to tell a listed user that publishing now overrides the
 * entry's review (or the missing one).
 */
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
