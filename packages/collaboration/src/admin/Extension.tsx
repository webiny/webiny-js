import React from "react";
import { RegisterFeature } from "@webiny/app-admin";
import { useFeatureFlags } from "@webiny/app-admin";
import { InternalContentEntryEditorConfig } from "@webiny/app-headless-cms";
import { ReactComponent as CommentIcon } from "@webiny/icons/comment.svg";
import { CollaborationFeature } from "./features/feature.js";
import { CommentsPresenterFeature } from "./presentation/comments/feature.js";
import { CommentMarkersDecorator } from "./cms/CommentMarkersDecorator.js";
import { CommentsSidePanel } from "./cms/CommentsSidePanel.js";
import { FieldMarkerDecorator } from "./cms/FieldMarkerDecorator.js";
import { FieldLabelDecorator } from "./cms/FieldLabelDecorator.js";

const { Sidebar } = InternalContentEntryEditorConfig;

export const Extension = () => {
    const featureFlags = useFeatureFlags();

    /*
     * Mirrors the API gate, so an unlicensed project has no comments panel. The
     * effective flags already combine the licence with the project's own feature flags, the same
     * check `WcpContext.canUseComments()` makes on the API.
     */
    if (!featureFlags.isEnabled("collaboration.comments")) {
        return null;
    }

    return (
        <>
            <RegisterFeature feature={CollaborationFeature} />
            <RegisterFeature feature={CommentsPresenterFeature} />
            <CommentMarkersDecorator />
            <InternalContentEntryEditorConfig>
                <Sidebar.Panel
                    name={"comments"}
                    label={"Comments"}
                    icon={<CommentIcon />}
                    before={"aiAssistant"}
                    element={<CommentsSidePanel />}
                />
            </InternalContentEntryEditorConfig>
            <FieldMarkerDecorator />
            <FieldLabelDecorator />
        </>
    );
};
