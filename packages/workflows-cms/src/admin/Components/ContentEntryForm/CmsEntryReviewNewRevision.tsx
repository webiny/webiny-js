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
