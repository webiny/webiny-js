import { useCallback } from "react";
import { useFeature } from "@webiny/app";
import { useRoute } from "@webiny/app";
import { useToast } from "@webiny/admin-ui";
import { usePermission } from "@webiny/app-headless-cms/admin/hooks/usePermission.js";
import { useIsModelPublishable } from "@webiny/app-headless-cms/admin/hooks/useIsModelPublishable.js";
import { useContentEntryFormPresenter } from "@webiny/app-headless-cms/presentation/contentEntries/form/useContentEntryFormPresenter.js";
import { RevisionsListFeature } from "@webiny/app-headless-cms/presentation/contentEntries/revisionsList/feature.js";
import { useCmsEntryReview } from "~/admin/features/editorReview/useCmsEntryReview.js";
import { ReviewableModel } from "~/admin/utils/ReviewableModel.js";

export interface CreateNewRevision {
    // False when the user cannot edit the entry or the model cannot publish (no revisions).
    available: boolean;
    // True while the review status is unknown (loading or failed) on a reviewable model.
    disabled: boolean;
    create: () => Promise<void>;
}

/*
 * Starts a new revision of the entry in the editor and moves the route to it. The base "New
 * Revision" button needs `canCreateNewRevision`, which the review rules turn off for rejected,
 * approved and in-review revisions; this does not depend on it, so a new revision can always be
 * started once the review status is known.
 */
export const useCreateNewRevision = (): CreateNewRevision => {
    const toast = useToast();
    const { setRouteParams } = useRoute();
    const { canEdit } = usePermission();
    const isPublishable = useIsModelPublishable();
    const formPresenter = useContentEntryFormPresenter();
    const session = useCmsEntryReview();
    const { presenter: revisionsPresenter } = useFeature(RevisionsListFeature);

    const { entry, model } = formPresenter.vm;
    const status = session.presenter.vm.status;
    const isStatusUnknown = status === "loading" || status === "failed";
    const isBlocked = ReviewableModel.from(model).isReviewable() && isStatusUnknown;

    const create = useCallback(async () => {
        if (!entry) {
            return;
        }

        const newEntry = await revisionsPresenter.createRevision(entry.id);

        if (!newEntry) {
            toast.showWarningToast({
                title: "Could not create a new revision."
            });
            return;
        }

        setRouteParams(params => {
            return { ...params, id: newEntry.id };
        });
    }, [entry, revisionsPresenter, toast, setRouteParams]);

    return {
        available: !!entry && isPublishable && canEdit(entry, "cms.contentEntry"),
        disabled: !entry?.id || isBlocked,
        create
    };
};
