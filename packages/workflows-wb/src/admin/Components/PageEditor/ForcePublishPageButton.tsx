import React from "react";
import { useMemo } from "react";
import { Button } from "@webiny/admin-ui";
import { useToast } from "@webiny/admin-ui";
import { useRouter } from "@webiny/app-admin";
import { Confirmation } from "@webiny/app-admin/features/confirmation/abstractions.js";
import { useContainer } from "@webiny/app";
import { useFeature } from "@webiny/app";
import { ReactComponent as PublishIcon } from "@webiny/icons/publish.svg";
import type { EditorPage } from "@webiny/website-builder-sdk";
import { usePublishPage } from "@webiny/app-website-builder/features/pages/index.js";
import { useSelectFromDocument } from "@webiny/app-website-builder/BaseEditor/hooks/useSelectFromDocument.js";
import { Routes } from "@webiny/app-website-builder/routes.js";
import { FORCE_PUBLISH_DIALOG } from "@webiny/workflows/admin/review/publishingOverrides/constants.js";
import type { ForcePublishConfirmParams } from "@webiny/workflows/admin/review/publishingOverrides/components/ForcePublishConfirmParams.js";
import { FORCE_PUBLISH_PAGE_ACTIVE_REVIEW_TEXT } from "@webiny/workflows/admin/review/publishingOverrides/forcePublishCopy.js";
import { FORCE_PUBLISH_PAGE_NO_REVIEW_TEXT } from "@webiny/workflows/admin/review/publishingOverrides/forcePublishCopy.js";
import { WbPageReviewFeature } from "~/admin/features/editorReview/feature.js";

export const ForcePublishPageButton = () => {
    const container = useContainer();
    const confirmation = useMemo(() => container.resolve(Confirmation), [container]);
    const { session } = useFeature(WbPageReviewFeature);
    const { goToRoute } = useRouter();
    const { showSuccessToast, showWarningToast } = useToast();
    const { publishPage } = usePublishPage();

    const folderId = useSelectFromDocument<string, EditorPage>(
        document => document.location.folderId
    );
    const id = useSelectFromDocument(document => document.id);

    const publish = async () => {
        let text = FORCE_PUBLISH_PAGE_ACTIVE_REVIEW_TEXT;
        if (session.presenter.vm.reviewKind === "none") {
            text = FORCE_PUBLISH_PAGE_NO_REVIEW_TEXT;
        }
        const params: ForcePublishConfirmParams = { text };

        const published = await confirmation.confirm(FORCE_PUBLISH_DIALOG, params, async () => {
            const result = await publishPage({ id });
            if (result.isFail()) {
                showWarningToast({
                    title: "Could not publish the page.",
                    description: result.error.message
                });
                return false;
            }
            return true;
        });

        if (!published) {
            return;
        }

        showSuccessToast({
            title: "Page was published successfully!"
        });

        goToRoute(Routes.Pages.List, { folderId });
    };

    return <Button variant="primary" text={"Publish"} onClick={publish} icon={<PublishIcon />} />;
};
