import { useEffect } from "react";
import { $getSelection } from "lexical";
import { $isRangeSelection } from "lexical";
import { COMMAND_PRIORITY_EDITOR } from "lexical";
import type { FontColorPayload } from "@webiny/lexical-nodes";
import { ADD_FONT_COLOR_COMMAND } from "@webiny/lexical-nodes";
import { useRichTextEditor } from "~/hooks/index.js";
import { applyColorToSelection } from "./applyColorToSelection.js";

export const FontColorPlugin = () => {
    const { editor } = useRichTextEditor();

    useEffect(() => {
        return editor.registerCommand<FontColorPayload>(
            ADD_FONT_COLOR_COMMAND,
            payload => {
                editor.update(() => {
                    const { color } = payload;
                    const selection = $getSelection();

                    if ($isRangeSelection(selection)) {
                        applyColorToSelection(selection, color);
                    }
                });
                return true;
            },
            COMMAND_PRIORITY_EDITOR
        );
    }, [editor]);

    return null;
};
