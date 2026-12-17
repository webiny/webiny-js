import React from "react";
import { useEffect } from "react";
import { useFeature } from "@webiny/app";
import { AssistantComposerControlsFeature } from "@webiny/app-admin";
import { PromptContextFeature } from "./feature.js";
import { PromptContextChips } from "./PromptContextChips.js";

/** The name the server reads the project and persona choice under. */
const PROMPT_CONTEXT_CONTROL = "promptContext";

/**
 * Puts the project and persona pickers under the assistant's question box while the calling
 * component is mounted, and sends their choice with every question.
 */
export const usePromptContextControl = () => {
    const { promptContext } = useFeature(PromptContextFeature);
    const { composerControls } = useFeature(AssistantComposerControlsFeature);

    useEffect(() => {
        const owner = composerControls.register([
            {
                name: PROMPT_CONTEXT_CONTROL,
                element: <PromptContextChips />,
                value: () => promptContext.value(),
                // A file still uploading would be left out of the question, so the composer waits.
                pending: () => promptContext.vm.uploading,
                // Files dropped on the question box or pasted into it are uploaded for the chat.
                acceptFiles: files => {
                    void promptContext.uploadFiles(files);
                }
            }
        ]);
        return () => composerControls.unregister(owner);
    }, []);
};
