import React, { useCallback, useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useRichTextEditor } from "~/hooks/index.js";
import { OPEN_LINK_FORM_COMMAND } from "~/commands/link.js";
import { getSelectedNode } from "~/utils/getSelectedNode.js";
import { sanitizeUrl } from "~/utils/sanitizeUrl.js";
import { $isAutoLinkNode, $isLinkNode, TOGGLE_LINK_COMMAND } from "@webiny/lexical-nodes";
import { isChildOfLinkEditor } from "~/plugins/FloatingLinkEditorPlugin/isChildOfLinkEditor.js";
import debounce from "lodash/debounce.js";
import {
    $getSelection,
    $isRangeSelection,
    BLUR_COMMAND,
    COMMAND_PRIORITY_CRITICAL,
    COMMAND_PRIORITY_EDITOR,
    COMMAND_PRIORITY_LOW,
    SELECTION_CHANGE_COMMAND,
    mergeRegister,
    $findMatchingParent
} from "lexical";
import { FloatingLinkEditor } from "./FloatingLinkEditor.js";
import { NewLinkEditor } from "./NewLinkEditor.js";
import { LinkSelection } from "./LinkSelection.js";
import { LinkData, LinkFormProps } from "./types.js";

interface FloatingLinkEditorProps {
    LinkForm: React.FunctionComponent<LinkFormProps>;
}

export const FloatingLinkEditorController = (props: FloatingLinkEditorProps) => {
    const { editor, getOverlaysElement } = useRichTextEditor();
    const [isLink, setIsLink] = useState(false);
    const [isNewLink, setIsNewLink] = useState(false);
    // The selection the new link's form is open for.
    const newLinkSelectionRef = useRef<LinkSelection | null>(null);
    // The selection a new link was just saved for. It's inside a link now, but the form stays closed.
    const savedSelectionRef = useRef<LinkSelection | null>(null);

    const debounceSetIsLink = useCallback(debounce(setIsLink, 50), []);

    const closeNewLink = useCallback(() => {
        newLinkSelectionRef.current = null;
        setIsNewLink(false);
    }, []);

    const cancelNewLink = useCallback(() => {
        closeNewLink();
        // Back to the text, with the same selection. It didn't change, so nobody is told about it:
        // the floating toolbar, which hides while the form is open, needs to know it can show again.
        editor.focus(() => {
            editor.dispatchCommand(SELECTION_CHANGE_COMMAND, undefined);
        });
    }, [editor, closeNewLink]);

    const saveNewLink = useCallback(
        ({ url, target, alt }: LinkData) => {
            // A form with slow validation can save after it was closed. The selection may be on other
            // text by then.
            if (newLinkSelectionRef.current === null) {
                return;
            }

            closeNewLink();
            editor.update(
                () => {
                    editor.dispatchCommand(TOGGLE_LINK_COMMAND, {
                        url: sanitizeUrl(url),
                        target,
                        alt
                    });
                },
                { discrete: true }
            );

            // The update above opened the form for the link it added.
            debounceSetIsLink.cancel();
            setIsLink(false);
            savedSelectionRef.current = editor
                .getEditorState()
                .read(() => LinkSelection.from($getSelection()));
        },
        [editor, closeNewLink]
    );

    const updateToolbar = useCallback(() => {
        const selection = $getSelection();
        const linkSelection = LinkSelection.from(selection);

        if (
            newLinkSelectionRef.current !== null &&
            !newLinkSelectionRef.current.equals(linkSelection)
        ) {
            closeNewLink();
        }

        if (!$isRangeSelection(selection)) {
            return;
        }

        if (savedSelectionRef.current?.equals(linkSelection)) {
            return;
        }
        savedSelectionRef.current = null;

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
                        closeNewLink();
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
                    closeNewLink();
                    return false;
                },
                COMMAND_PRIORITY_CRITICAL
            ),
            editor.registerCommand(
                OPEN_LINK_FORM_COMMAND,
                () => {
                    const selection = LinkSelection.from($getSelection());
                    if (selection === null) {
                        return true;
                    }

                    if (selection.isInLink()) {
                        setIsLink(true);
                    } else if (selection.canBeLinked()) {
                        newLinkSelectionRef.current = selection;
                        setIsLink(false);
                        setIsNewLink(true);
                    }
                    return true;
                },
                COMMAND_PRIORITY_EDITOR
            )
        );
    }, [editor, updateToolbar, closeNewLink]);

    return createPortal(
        <>
            <FloatingLinkEditor isVisible={isLink} editor={editor} LinkForm={props.LinkForm} />
            {isNewLink ? (
                <NewLinkEditor
                    editor={editor}
                    LinkForm={props.LinkForm}
                    onSave={saveNewLink}
                    onCancel={cancelNewLink}
                    onLeave={closeNewLink}
                />
            ) : null}
        </>,
        getOverlaysElement()
    );
};
