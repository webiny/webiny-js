import { useEffect } from "react";
import { $getSelection } from "lexical";
import { $isRangeSelection } from "lexical";
import { COMMAND_PRIORITY_EDITOR } from "lexical";
import { formatToParagraph } from "@webiny/lexical-nodes";
import { formatToHeading } from "@webiny/lexical-nodes";
import type { HeadingTagType } from "@lexical/rich-text";
import { useRichTextEditor } from "~/hooks/index.js";
import type { TypographyPayload } from "~/commands/index.js";
import { ADD_TYPOGRAPHY_COMMAND } from "~/commands/index.js";

export const TypographyPlugin = () => {
    const { editor } = useRichTextEditor();

    useEffect(() => {
        return editor.registerCommand<TypographyPayload>(
            ADD_TYPOGRAPHY_COMMAND,
            payload => {
                const selection = $getSelection();
                // paragraph
                if ($isRangeSelection(selection) && payload.value.id && payload.value.tag === "p") {
                    formatToParagraph(editor, payload.value.id);
                }
                // heading
                if (
                    $isRangeSelection(selection) &&
                    payload.value.id &&
                    payload.value.tag.includes("h")
                ) {
                    formatToHeading(editor, payload.value.tag as HeadingTagType, payload.value.id);
                }
                return true;
            },
            COMMAND_PRIORITY_EDITOR
        );
    }, [editor]);

    return null;
};
