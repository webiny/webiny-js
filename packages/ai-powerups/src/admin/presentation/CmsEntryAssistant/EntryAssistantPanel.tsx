import React from "react";
import { useEffect } from "react";
import { observer } from "mobx-react-lite";
import { useFeature } from "@webiny/app";
import { AiChatsPanelRenderer } from "@webiny/app-admin";
import { useContentEntryFormPresenter } from "@webiny/app-headless-cms/exports/admin/cms/entry/editor.js";
import { useSidebarPanel } from "@webiny/app-headless-cms/exports/admin/cms/entry/editor.js";
import { ReactComponent as CollapseIcon } from "@webiny/icons/left_panel_open.svg";
import { usePromptContextControl } from "~/admin/presentation/AssistantPromptContext/usePromptContextControl.js";
import { EntryEditorAssistantFeature } from "./feature.js";
import { createEntryEditorSource } from "./createEntryEditorSource.js";

/** The entry editor sidebar's column width. */
const WIDTH = 384;

/**
 * The AI chats panel in the entry editor's sidebar. While the editor is open it also connects the
 * assistant to the entry: the connector describes the entry and offers the tools that change its
 * form, and the project and persona pickers sit under the question box. The panel stays mounted
 * while closed, so the connection does not depend on it being open.
 *
 * The chats draw their own header, with the chat's title and its buttons, so the sidebar draws none.
 */
export const EntryAssistantPanel = observer(() => {
    const presenter = useContentEntryFormPresenter();
    const { connector } = useFeature(EntryEditorAssistantFeature);
    const panel = useSidebarPanel();

    useEffect(() => {
        const source = createEntryEditorSource(presenter);
        connector.attach(source);
        return () => connector.detach();
    }, [presenter]);

    usePromptContextControl();

    return (
        <AiChatsPanelRenderer
            className={"h-full"}
            width={WIDTH}
            onClose={() => panel.close()}
            closeLabel={"Close AI assistant"}
            closeIcon={<CollapseIcon />}
        />
    );
});
