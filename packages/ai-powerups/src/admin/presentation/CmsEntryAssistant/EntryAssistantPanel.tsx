import React, { useCallback, useEffect } from "react";
import { observer } from "mobx-react-lite";
import { useFeature, useLocalStorage, useLocalStorageValue } from "@webiny/app";
import { AiChatsPanelRenderer, AssistantComposerControlsFeature } from "@webiny/app-admin";
import { CollapsibleSidePanel } from "@webiny/admin-ui";
import { useContentEntryFormPresenter } from "@webiny/app-headless-cms/presentation/contentEntries/form/useContentEntryFormPresenter.js";
import { ReactComponent as CollapseIcon } from "@webiny/icons/left_panel_open.svg";
import { PromptContextFeature } from "~/admin/presentation/WbAssistant/promptContextFeature.js";
import { PromptContextChips } from "~/admin/presentation/WbAssistant/PromptContextChips.js";
import { EntryEditorAssistantFeature } from "./feature.js";
import type { EntryEditorSource } from "./abstractions.js";

const WIDTH = 400;

const OPEN_KEY = "cms-entry-editor/assistant-panel/open";

/** The name the server reads the project and persona choice under. */
const PROMPT_CONTEXT_CONTROL = "promptContext";

/** Open or collapsed, kept across entries. Collapsed until the user opens it. */
const usePanelOpen = (): [boolean, (open: boolean) => void] => {
    const localStorage = useLocalStorage();
    const open = useLocalStorageValue<boolean>(OPEN_KEY) === true;
    const setOpen = useCallback((value: boolean) => localStorage.set(OPEN_KEY, value), []);
    return [open, setOpen];
};

/**
 * The AI chats panel on the right of the entry editor. While the editor is open it also connects
 * the assistant to the entry: the connector describes the entry and offers the tools that change its
 * form, and the project and persona pickers sit under the question box. The panel stays mounted
 * while collapsed, so the connection does not depend on it being open.
 */
export const EntryAssistantPanel = observer(() => {
    const presenter = useContentEntryFormPresenter();
    const { connector } = useFeature(EntryEditorAssistantFeature);
    const { promptContext } = useFeature(PromptContextFeature);
    const { composerControls } = useFeature(AssistantComposerControlsFeature);
    const [open, setOpen] = usePanelOpen();

    useEffect(() => {
        const source: EntryEditorSource = {
            state: () => {
                const { form, model, entry, status } = presenter.vm;
                if (!form) {
                    return null;
                }
                return {
                    modelId: model.modelId,
                    modelName: model.name,
                    entryId: entry?.id || null,
                    title: entry?.meta?.title || null,
                    status: status ?? null,
                    form
                };
            },
            canEdit: () => presenter.vm.canSave
        };
        connector.attach(source);
        return () => connector.detach();
    }, [presenter]);

    useEffect(() => {
        const owner = composerControls.register([
            {
                name: PROMPT_CONTEXT_CONTROL,
                element: <PromptContextChips />,
                value: () => promptContext.value()
            }
        ]);
        return () => composerControls.unregister(owner);
    }, []);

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
