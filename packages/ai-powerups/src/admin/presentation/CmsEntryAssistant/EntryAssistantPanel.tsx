import React from "react";
import { useEffect } from "react";
import { observer } from "mobx-react-lite";
import { useFeature } from "@webiny/app";
import { AiChatsPanelRenderer } from "@webiny/app-admin";
import { CollapsibleSidePanel } from "@webiny/admin-ui";
import { useContentEntryFormPresenter } from "@webiny/app-headless-cms/exports/admin/cms/entry/editor.js";
import { usePanelOpen } from "@webiny/app-headless-cms/presentation/contentEntries/views/usePanelOpen.js";
import { ReactComponent as CollapseIcon } from "@webiny/icons/left_panel_open.svg";
import { isEntryAssistantEnabled } from "~/shared/isEntryAssistantEnabled.js";
import { usePromptContextControl } from "~/admin/presentation/AssistantPromptContext/usePromptContextControl.js";
import { EntryEditorAssistantFeature } from "./feature.js";
import { createEntryEditorSource } from "./createEntryEditorSource.js";

const WIDTH = 400;

/**
 * A model tagged `$aiAssistant:false` gets no panel, and the assistant is not connected to its
 * entries. Internal models (Tenant, Language, Webhook...) carry the tag.
 */
export const EntryAssistantPanel = observer(() => {
    const presenter = useContentEntryFormPresenter();

    if (!isEntryAssistantEnabled(presenter.vm.model)) {
        return null;
    }

    return <EntryAssistantSidePanel />;
});

/**
 * The AI chats panel on the right of the entry editor. While the editor is open it also connects
 * the assistant to the entry: the connector describes the entry and offers the tools that change its
 * form, and the project and persona pickers sit under the question box. The panel stays mounted
 * while collapsed, so the connection does not depend on it being open.
 */
const EntryAssistantSidePanel = observer(() => {
    const presenter = useContentEntryFormPresenter();
    const { connector } = useFeature(EntryEditorAssistantFeature);
    // Collapsed until the user opens it.
    const [open, setOpen] = usePanelOpen("cms-entry-editor/assistant-panel", false);

    useEffect(() => {
        const source = createEntryEditorSource(presenter);
        connector.attach(source);
        return () => connector.detach();
    }, [presenter]);

    usePromptContextControl();

    return (
        <CollapsibleSidePanel
            open={open}
            label={"AI assistant"}
            side={"right"}
            width={WIDTH}
            bordered={true}
            onExpand={() => setOpen(true)}
            className={"h-full bg-neutral-base"}
        >
            {/*
             * Sized here as well: below 1024px `SidePanel` positions itself absolutely, and this
             * host would otherwise measure 0.
             */}
            <div className={"relative h-full"} style={{ width: WIDTH }}>
                <AiChatsPanelRenderer
                    className={"h-full"}
                    width={WIDTH}
                    onClose={() => setOpen(false)}
                    closeLabel={"Collapse AI assistant"}
                    closeIcon={<CollapseIcon />}
                />
            </div>
        </CollapsibleSidePanel>
    );
});
