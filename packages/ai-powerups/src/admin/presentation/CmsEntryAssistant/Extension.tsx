import React from "react";
import { RegisterFeature } from "@webiny/app-admin";
import { useFeatureFlags } from "@webiny/app-admin";
import { InternalContentEntryEditorConfig } from "@webiny/app-headless-cms/admin/config/contentEntries/index.js";
import { ReactComponent as AiIcon } from "@webiny/icons/auto_awesome.svg";
import { EntryAssistantPanel } from "./EntryAssistantPanel.js";
import { EntryEditorAssistantFeature } from "./feature.js";

const { Sidebar } = InternalContentEntryEditorConfig;

/**
 * The admin assistant in the content entry editor: a panel beside the form, and tools that let it
 * fill in and change the entry open in the editor.
 */
export const CmsEntryAssistant = () => {
    const featureFlags = useFeatureFlags();

    /*
     * Writing entries is AI entry generation, licensed on its own. Without it the editor has no
     * assistant panel and offers no entry tools; the assistant stays in the command palette.
     */
    const assistant = featureFlags.isEnabled("aiPowerups.adminAssistant");
    const entryGeneration = featureFlags.isEnabled("aiPowerups.cms.entryGeneration");
    if (!assistant || !entryGeneration) {
        return null;
    }

    return (
        <>
            <RegisterFeature feature={EntryEditorAssistantFeature} />
            <InternalContentEntryEditorConfig>
                <Sidebar.Panel
                    name={"aiAssistant"}
                    label={"AI assistant"}
                    icon={<AiIcon />}
                    header={false}
                    element={<EntryAssistantPanel />}
                />
            </InternalContentEntryEditorConfig>
        </>
    );
};
