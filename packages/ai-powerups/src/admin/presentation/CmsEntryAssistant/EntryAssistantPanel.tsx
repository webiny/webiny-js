import React from "react";
import { observer } from "mobx-react-lite";
import { useContentEntryFormPresenter } from "@webiny/app-headless-cms/exports/admin/cms/entry/editor.js";
import { isEntryAssistantEnabled } from "~/shared/isEntryAssistantEnabled.js";
import { EntryAssistantSidePanel } from "./EntryAssistantSidePanel.js";

export const EntryAssistantPanel = observer(() => {
    const presenter = useContentEntryFormPresenter();

    // Gated before the side panel mounts, so the assistant never connects to the entry.
    if (!isEntryAssistantEnabled(presenter.vm.model)) {
        return null;
    }

    return <EntryAssistantSidePanel />;
});
