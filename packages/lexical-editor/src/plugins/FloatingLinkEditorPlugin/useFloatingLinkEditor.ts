import { useCallback, useEffect, useRef, useState } from "react";
import {
    SELECTION_CHANGE_COMMAND,
    type BaseSelection,
    type LexicalEditor,
    COMMAND_PRIORITY_LOW,
    $getSelection,
    $isRangeSelection,
    mergeRegister
} from "lexical";
import { $isLinkNode, TOGGLE_LINK_COMMAND } from "@webiny/lexical-nodes";
import { getSelectedNode } from "~/utils/getSelectedNode.js";
import { sanitizeUrl } from "~/utils/sanitizeUrl.js";
import { OPEN_LINK_FORM_COMMAND } from "~/commands/link.js";
import { LinkSelection } from "./LinkSelection.js";
import { LinkData } from "./types.js";
import { useFloatingPosition } from "./useFloatingPosition.js";

const emptyLinkData: LinkData = { url: "", target: null, alt: null };

function getLinkDataFromSelection(): LinkData {
    const selection = $getSelection();
    if (!$isRangeSelection(selection)) {
        return emptyLinkData;
    }

    const node = getSelectedNode(selection);
    const parent = node.getParent();

    if ($isLinkNode(parent)) {
        return {
            url: parent.getURL(),
            target: parent.getTarget(),
            alt: parent.getAlt()
        };
    }

    if ($isLinkNode(node)) {
        return {
            url: node.getURL(),
            target: node.getTarget(),
            alt: node.getAlt()
        };
    }

    return emptyLinkData;
}

export function useFloatingLinkEditor(editor: LexicalEditor) {
    const { elementRef: editorRef, setRange } = useFloatingPosition();
    const [linkData, setLinkData] = useState<LinkData>(emptyLinkData);
    const [lastSelection, setLastSelection] = useState<BaseSelection | null>(null);
    const suppressedSelectionRef = useRef<LinkSelection | null>(null);

    const updateLinkEditor = useCallback(() => {
        const selection = $getSelection();

        // If we're still on the same selection that was suppressed, hide the popover.
        if (suppressedSelectionRef.current !== null) {
            if (suppressedSelectionRef.current.equals(LinkSelection.from(selection))) {
                setRange(null);
                setLastSelection(null);
                setLinkData(emptyLinkData);
                return true;
            }
            // New selection — clear suppression.
            suppressedSelectionRef.current = null;
        }

        setLinkData(getLinkDataFromSelection());

        const nativeSelection = window.getSelection();
        const activeElement = document.activeElement;

        if (editorRef.current === null) {
            return;
        }

        const rootElement = editor.getRootElement();

        if (
            selection !== null &&
            nativeSelection !== null &&
            rootElement !== null &&
            rootElement.contains(nativeSelection.anchorNode)
        ) {
            setRange(nativeSelection.getRangeAt(0));
            setLastSelection(selection);
        } else if (!activeElement || activeElement.className !== "link-input") {
            setRange(null);
            setLastSelection(null);
            setLinkData(emptyLinkData);
        }

        return true;
    }, [editor, editorRef, setRange]);

    const removeLink = useCallback(() => {
        editor.dispatchCommand(TOGGLE_LINK_COMMAND, null);
    }, [editor]);

    const applyChanges = useCallback(
        (linkData: LinkData) => {
            const confirmedLinkData = {
                url: sanitizeUrl(linkData.url),
                target: linkData.target,
                alt: linkData.alt
            };

            if (lastSelection !== null) {
                editor.read(() => {
                    suppressedSelectionRef.current = LinkSelection.from($getSelection());
                });

                editor.dispatchCommand(TOGGLE_LINK_COMMAND, confirmedLinkData);
            }

            setLastSelection(null);
        },
        [editor, lastSelection]
    );

    useEffect(() => {
        return mergeRegister(
            editor.registerUpdateListener(({ editorState }) => {
                editorState.read(() => {
                    updateLinkEditor();
                });
            }),

            editor.registerCommand(
                SELECTION_CHANGE_COMMAND,
                () => {
                    updateLinkEditor();
                    return false;
                },
                COMMAND_PRIORITY_LOW
            ),

            editor.registerCommand(
                OPEN_LINK_FORM_COMMAND,
                () => {
                    // Asked for explicitly: show the popover also right after a save.
                    suppressedSelectionRef.current = null;
                    updateLinkEditor();
                    return false;
                },
                COMMAND_PRIORITY_LOW
            )
        );
    }, [editor, updateLinkEditor]);

    useEffect(() => {
        editor.read(() => {
            updateLinkEditor();
        });
    }, [editor, updateLinkEditor]);

    return { editorRef, linkData, applyChanges, removeLink };
}
