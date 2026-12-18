import React, { useCallback } from "react";
import { observer } from "mobx-react-lite";
import { useFeature } from "@webiny/app";
import { useRoute } from "@webiny/app";
import { Button, useToast } from "@webiny/admin-ui";
import { useWorkflowState } from "@webiny/app-workflows";
import { InternalContentEntryEditorConfig, usePermission } from "@webiny/app-headless-cms";
import { useContentEntryFormPresenter } from "@webiny/app-headless-cms/presentation/contentEntries/form/useContentEntryFormPresenter.js";
import { RevisionsListFeature } from "@webiny/app-headless-cms/presentation/contentEntries/revisionsList/feature.js";
import { ReactComponent as NewReleaseIcon } from "@webiny/icons/new_releases.svg";
import { ReactComponent as NewRevisionIcon } from "@webiny/icons/add.svg";
import { IsModelPublishable } from "@webiny/app-headless-cms/exports/admin/cms.js";
import { OptionsMenuItem } from "@webiny/app-admin";

const { Actions } = InternalContentEntryEditorConfig;

/*
 * Creates a new revision from the one on screen and opens it. The new revision starts without a
 * content review, so it can be changed.
 */
const useCreateNewRevision = () => {
    const toast = useToast();
    const { setRouteParams } = useRoute();
    const formPresenter = useContentEntryFormPresenter();
    const { presenter: revisionsPresenter } = useFeature(RevisionsListFeature);

    const entry = formPresenter.vm.entry;

    const createNewRevision = useCallback(async () => {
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
    }, [entry, revisionsPresenter]);

    return { entry, createNewRevision, loading: revisionsPresenter.vm.loading };
};

const CreateNewRevisionMenuItem = () => {
    const { canEdit } = usePermission();
    const { entry, createNewRevision } = useCreateNewRevision();

    if (!entry || !canEdit(entry, "cms.contentEntry")) {
        return null;
    }

    return (
        <OptionsMenuItem
            icon={<NewReleaseIcon />}
            disabled={!entry.id}
            label={`Create New Revision`}
            onAction={createNewRevision}
            data-testid={"cms.content-form.header.createNewRevision"}
        />
    );
};

/*
 * A content review blocks changes to its revision, which hides Save and, until approval, Publish.
 * Without this button, the only way forward would be the options menu.
 */
const CreateNewRevisionTopBarButton = observer(() => {
    const { canEdit } = usePermission();
    const formPresenter = useContentEntryFormPresenter();
    const { presenter: workflowPresenter } = useWorkflowState();
    const { entry, createNewRevision, loading } = useCreateNewRevision();

    const isBlockedByReview =
        workflowPresenter.vm.hasState &&
        !formPresenter.vm.canSave &&
        // Published and unpublished revisions already get the default "New Revision" button.
        !formPresenter.vm.canCreateNewRevision;

    if (!entry || !isBlockedByReview || !canEdit(entry, "cms.contentEntry")) {
        return null;
    }

    return (
        <Button
            variant={"secondary"}
            text={"New Revision"}
            onClick={createNewRevision}
            // Each click creates a revision, so wait for the one in progress.
            disabled={loading || formPresenter.vm.loading !== null}
            icon={<NewRevisionIcon />}
            data-testid={"cms.content-form.header.workflowCreateNewRevision"}
        />
    );
});

export const CmsEntryFormCreateNewRevisionButton = () => {
    return (
        <InternalContentEntryEditorConfig>
            <IsModelPublishable>
                <Actions.ButtonAction
                    name={"cms/workflows/createNewRevision"}
                    element={<CreateNewRevisionTopBarButton />}
                />
                <Actions.MenuItemAction
                    name={"createNewRevision"}
                    element={<CreateNewRevisionMenuItem />}
                />
            </IsModelPublishable>
        </InternalContentEntryEditorConfig>
    );
};
