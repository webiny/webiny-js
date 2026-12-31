import React, { useCallback } from "react";
import { $isLinkNode, TOGGLE_LINK_COMMAND } from "@webiny/lexical-nodes";
import { OPEN_LINK_FORM_COMMAND } from "~/commands/link.js";
import { getNodeFromSelection } from "~/hooks/useCurrentElement.js";
import { useDeriveValueFromSelection } from "~/hooks/useCurrentSelection.js";
import { useRichTextEditor } from "~/hooks/index.js";
import { NewLink } from "~/plugins/FloatingLinkEditorPlugin/NewLink.js";
import { ReactComponent as LinkIcon } from "@webiny/icons/link.svg";
import cn from "clsx";

export const LinkAction = () => {
    const { editor } = useRichTextEditor();
    const isLink = useDeriveValueFromSelection(({ rangeSelection }) => {
        if (!rangeSelection) {
            return false;
        }
        const node = getNodeFromSelection(rangeSelection);
        return node ? $isLinkNode(node) || $isLinkNode(node.getParent()) : false;
    });

    const insertLink = useCallback(() => {
        if (isLink) {
            editor.dispatchCommand(TOGGLE_LINK_COMMAND, null);
            return;
        }

        const isFormOpen = editor.dispatchCommand(OPEN_LINK_FORM_COMMAND, undefined);
        if (!isFormOpen) {
            // This editor has no link form. Insert a placeholder, for whatever handles it instead.
            editor.dispatchCommand(TOGGLE_LINK_COMMAND, { url: NewLink.create().url });
        }
    }, [editor, isLink]);

    return (
        <button
            onClick={insertLink}
            className={cn("popup-item", "spaced", { active: isLink })}
            aria-label="Insert link"
        >
            <LinkIcon className="format" />
        </button>
    );
};
