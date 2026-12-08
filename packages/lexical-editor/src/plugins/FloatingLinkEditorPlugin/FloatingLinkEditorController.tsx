import React, { useCallback } from "react";
import { useState } from "react";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { useRichTextEditor } from "~/hooks/index.js";
import { getSelectedNode } from "~/utils/getSelectedNode.js";
import { $isAutoLinkNode } from "@webiny/lexical-nodes";
import { $isLinkNode } from "@webiny/lexical-nodes";
import { TOGGLE_LINK_COMMAND } from "@webiny/lexical-nodes";
import { isChildOfLinkEditor } from "~/plugins/FloatingLinkEditorPlugin/isChildOfLinkEditor.js";
import debounce from "lodash/debounce.js";
import { $getSelection } from "lexical";
import { $isRangeSelection } from "lexical";
import { BLUR_COMMAND } from "lexical";
import { COMMAND_PRIORITY_CRITICAL } from "lexical";
import { COMMAND_PRIORITY_LOW } from "lexical";
import { SELECTION_CHANGE_COMMAND } from "lexical";
import { mergeRegister } from "lexical";
import { $findMatchingParent } from "lexical";
import { FloatingLinkEditor } from "./FloatingLinkEditor.js";
import { LinkFormProps } from "./types.js";

interface FloatingLinkEditorProps {
    LinkForm: React.FunctionComponent<LinkFormProps>;
}

export const FloatingLinkEditorController = (props: FloatingLinkEditorProps) => {
    const { editor, getOverlaysElement } = useRichTextEditor();
    const [isLink, setIsLink] = useState(false);

    const debounceSetIsLink = useCallback(debounce(setIsLink, 50), []);

    const updateToolbar = useCallback(() => {
        const selection = $getSelection();
        if (!$isRangeSelection(selection)) {
            return;
        }

        const node = getSelectedNode(selection);
        const linkParent = $findMatchingParent(node, $isLinkNode);
        const autoLinkParent = $findMatchingParent(node, $isAutoLinkNode);
        const isLinkOrChildOfLink = Boolean($isLinkNode(node) || linkParent);

        if (!isLinkOrChildOfLink) {
            // When hiding the toolbar, we want to hide immediately.
            setIsLink(false);
        }

        if (selection.dirty) {
            // We don't want this menu to open for auto links.
            if (linkParent != null && autoLinkParent == null) {
                // When showing the toolbar, we want to debounce it, because sometimes selection gets updated
                // multiple times, and the `selection.dirty` flag goes from true to false multiple times,
                // eventually settling on `false`, which we want to set once it has settled.
                debounceSetIsLink(true);
            }
        }
    }, []);

    useEffect(() => {
        return mergeRegister(
            editor.registerCommand(
                SELECTION_CHANGE_COMMAND,
                () => {
                    updateToolbar();
                    return false;
                },
                COMMAND_PRIORITY_CRITICAL
            ),
            editor.registerCommand(
                BLUR_COMMAND,
                payload => {
                    if (!isChildOfLinkEditor(payload.relatedTarget as HTMLElement)) {
                        setIsLink(false);
                    }

                    return false;
                },
                COMMAND_PRIORITY_LOW
            ),
            editor.registerCommand(
                TOGGLE_LINK_COMMAND,
                payload => {
                    // Only open the editor when there's a real range selection inside the
                    // editor. Otherwise (e.g. the link button clicked with no cursor in the
                    // editor) there's nothing to anchor to and the dialog jumps to (0, 0).
                    setIsLink(!!payload && $isRangeSelection($getSelection()));
                    return false;
                },
                COMMAND_PRIORITY_CRITICAL
            )
        );
    }, [editor, updateToolbar]);

    return createPortal(
        <FloatingLinkEditor isVisible={isLink} editor={editor} LinkForm={props.LinkForm} />,
        getOverlaysElement()
    );
};
