import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { OptionsMenuItem } from "@webiny/app-admin";
import { InternalContentEntryEditorConfig } from "@webiny/app-headless-cms/admin/config/contentEntries/index.js";
import { IsModelPublishable } from "@webiny/app-headless-cms/admin/components/IsModelPublishable.js";
import { ReactComponent as NewReleaseIcon } from "@webiny/icons/new_releases.svg";
import { useCreateNewRevision } from "./useCreateNewRevision.js";

const { Actions } = InternalContentEntryEditorConfig;

const CreateNewRevisionMenuItem = createReactiveComponent(() => {
    const newRevision = useCreateNewRevision();

    if (!newRevision.available) {
        return null;
    }

    return (
        <OptionsMenuItem
            icon={<NewReleaseIcon />}
            disabled={newRevision.disabled}
            label={`Create New Revision`}
            onAction={newRevision.create}
            data-testid={"cms.content-form.header.createNewRevision"}
        />
    );
});

/*
 * The base "New Revision" button needs `canCreateNewRevision`, which the review rules turn off for
 * rejected, approved and in-review revisions. This menu item does not depend on it, so a new
 * revision can always be started once the review status is known (for a rejected revision this is
 * the way, and the bar's lock text names it).
 */
export const CmsEntryReviewNewRevision = () => {
    return (
        <InternalContentEntryEditorConfig>
            <IsModelPublishable>
                <Actions.MenuItemAction
                    name={"createNewRevision"}
                    element={<CreateNewRevisionMenuItem />}
                />
            </IsModelPublishable>
        </InternalContentEntryEditorConfig>
    );
};
