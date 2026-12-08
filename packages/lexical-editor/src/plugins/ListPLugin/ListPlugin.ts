import { useEffect } from "react";
import { $getSelection } from "lexical";
import { $isRangeSelection } from "lexical";
import { mergeRegister } from "lexical";
import { COMMAND_PRIORITY_LOW } from "lexical";
import { INDENT_CONTENT_COMMAND } from "lexical";
import { INSERT_PARAGRAPH_COMMAND } from "lexical";
import { KEY_BACKSPACE_COMMAND } from "lexical";
import { OUTDENT_CONTENT_COMMAND } from "lexical";
import { $handleListInsertParagraph } from "@webiny/lexical-nodes";
import { indentList } from "@webiny/lexical-nodes";
import { insertList } from "@webiny/lexical-nodes";
import { outdentList } from "@webiny/lexical-nodes";
import { removeList } from "@webiny/lexical-nodes";
import { $isListNode } from "@webiny/lexical-nodes";
import { ListNode } from "@webiny/lexical-nodes";
import { ListItemNode } from "@webiny/lexical-nodes";
import { INSERT_ORDERED_LIST_COMMAND } from "~/commands/index.js";
import { INSERT_UNORDERED_LIST_COMMAND } from "~/commands/index.js";
import { REMOVE_LIST_COMMAND } from "~/commands/index.js";
import { useRichTextEditor } from "~/hooks/index.js";
import { getNodeFromSelection } from "~/hooks/useCurrentElement.js";

export function ListPlugin(): null {
    const { editor } = useRichTextEditor();

    useEffect(() => {
        if (!editor.hasNodes([ListNode, ListItemNode])) {
            throw new Error(
                "ListPlugin: ListNode and/or ListItemNode not registered in the editor!"
            );
        }
    }, [editor]);

    useEffect(() => {
        return mergeRegister(
            editor.registerCommand(
                INDENT_CONTENT_COMMAND,
                () => {
                    indentList();
                    return false;
                },
                COMMAND_PRIORITY_LOW
            ),
            editor.registerCommand(
                OUTDENT_CONTENT_COMMAND,
                () => {
                    outdentList();
                    return false;
                },
                COMMAND_PRIORITY_LOW
            ),
            editor.registerCommand(
                INSERT_ORDERED_LIST_COMMAND,
                ({ themeStyleId }) => {
                    insertList(editor, "number", themeStyleId);
                    return true;
                },
                COMMAND_PRIORITY_LOW
            ),
            editor.registerCommand(
                INSERT_UNORDERED_LIST_COMMAND,
                ({ themeStyleId }) => {
                    insertList(editor, "bullet", themeStyleId);
                    return true;
                },
                COMMAND_PRIORITY_LOW
            ),
            editor.registerCommand(
                KEY_BACKSPACE_COMMAND,
                (event: KeyboardEvent) => {
                    const selection = $getSelection();
                    if ($isRangeSelection(selection)) {
                        const node = getNodeFromSelection(selection);
                        if (!$isListNode(node)) {
                            return false;
                        }

                        // Check if list have one list item remain, without text.
                        if (node.getChildren().length === 1 && !node.getTextContent()) {
                            event.preventDefault();
                            removeList(editor);
                            return true;
                        }
                    }
                    return false;
                },
                COMMAND_PRIORITY_LOW
            ),
            editor.registerCommand(
                REMOVE_LIST_COMMAND,
                () => {
                    removeList(editor);
                    return true;
                },
                COMMAND_PRIORITY_LOW
            ),
            editor.registerCommand(
                INSERT_PARAGRAPH_COMMAND,
                () => {
                    return $handleListInsertParagraph();
                },
                COMMAND_PRIORITY_LOW
            )
        );
    }, [editor]);

    return null;
}
