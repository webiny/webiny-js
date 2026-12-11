import React from "react";
import { AdminConfig } from "@webiny/app-admin";
import { RegisterFeature } from "@webiny/app-admin";
import { useFeatureFlags } from "@webiny/app-admin";
import { InternalContentEntryEditorConfig } from "@webiny/app-headless-cms";
import { ReactComponent as ActivityLogIcon } from "@webiny/icons/history.svg";
import { ACTIVITY_LOG_PERMISSIONS_SCHEMA } from "~/admin/domain/permissionsSchema.js";
import { ListActivityRecordsFeature } from "~/admin/features/listActivityRecords/feature.js";
import { ActivityPanel } from "~/admin/presentation/activityPanel/components/ActivityPanel.js";
import { ActivityToggleButton } from "~/admin/presentation/activityPanel/components/ActivityToggleButton.js";
import { ActivityPanelFeature } from "~/admin/presentation/activityPanel/feature.js";

const { Security } = AdminConfig;
const { Actions } = InternalContentEntryEditorConfig;
const { Panel } = InternalContentEntryEditorConfig;

export const Extension = () => {
    const featureFlags = useFeatureFlags();

    /*
     * Mirrors the API gate, so an unlicensed project shows no activity log. The effective flags
     * already combine the licence with the project's own feature flags, the same check
     * `WcpContext.canUseActivityLog()` makes on the API.
     */
    if (!featureFlags.isEnabled("collaboration.activityLog")) {
        return null;
    }

    return (
        <>
            <RegisterFeature feature={ListActivityRecordsFeature} />
            <RegisterFeature feature={ActivityPanelFeature} />
            <AdminConfig>
                <Security.Permissions
                    name={"activityLog"}
                    title={"Activity log"}
                    description={"Who may read entries' activity timelines, and see who did what."}
                    icon={<ActivityLogIcon />}
                    schema={ACTIVITY_LOG_PERMISSIONS_SCHEMA}
                />
            </AdminConfig>
            <InternalContentEntryEditorConfig>
                {/*
                  Beside comments. `before` resolves by name, and an unknown name puts the action at
                  the end of the toolbar, so a project that removes comments gets the toggle after
                  the save actions.
                */}
                <Actions.ButtonAction
                    before={"comments"}
                    name={"activityLog"}
                    element={<ActivityToggleButton />}
                />
                <Panel name={"activityLog"} element={<ActivityPanel />} />
            </InternalContentEntryEditorConfig>
        </>
    );
};
