import React, { useEffect, useLayoutEffect, useRef } from "react";
import type { LexicalEditor } from "lexical";
import { $getSelection } from "lexical";
import { positionNodeOnRange } from "@lexical/utils";
import type { LinkData, LinkFormProps } from "./types.js";
import { useFloatingPosition } from "./useFloatingPosition.js";
import { LinkSelection } from "./LinkSelection.js";
import { NewLink } from "./NewLink.js";

// The form resets when it gets a new object.
const newLinkData = NewLink.create();

// Focusing the form before it has its position must not scroll the page.
const initialStyle: React.CSSProperties = {
    position: "fixed",
    left: "-10000px",
    top: "-10000px",
    opacity: 1
};

interface NewLinkEditorProps {
    editor: LexicalEditor;
    LinkForm: React.FunctionComponent<LinkFormProps>;
    onSave: (linkData: LinkData) => void;
    /** The user dismissed the form. */
    onCancel: () => void;
    /** The user pressed somewhere outside the form. */
    onLeave: () => void;
}

/**
 * The link form for a link that isn't in the content yet. The text it's for is only highlighted: the
 * browser doesn't show the editor's selection while the focus is in the form.
 */
export function NewLinkEditor({ editor, LinkForm, onSave, onCancel, onLeave }: NewLinkEditorProps) {
    const { elementRef, setRange } = useFloatingPosition();
    const isPressInsideRef = useRef(false);

    useLayoutEffect(() => {
        const { selectionRange, linkedRange } = editor.read(() => {
            const selection = LinkSelection.from($getSelection());
            return {
                selectionRange: selection?.getRange(editor) ?? null,
                linkedRange: selection?.getLinkedRange(editor) ?? null
            };
        });

        setRange(selectionRange);

        if (!linkedRange) {
            return;
        }

        const highlight = () =>
            positionNodeOnRange(editor, linkedRange, nodes => {
                nodes.forEach(node => node.classList.add("new-link-highlight"));
            });

        let removeHighlight = highlight();

        // Lexical moves the highlight when the content changes, but not when a resize rewraps the text.
        const onResize = () => {
            removeHighlight();
            removeHighlight = highlight();
        };

        window.addEventListener("resize", onResize);
        return () => {
            window.removeEventListener("resize", onResize);
            removeHighlight();
        };
    }, [editor, setRange]);

    useEffect(() => {
        const onPointerDown = () => {
            if (!isPressInsideRef.current) {
                onLeave();
            }
            isPressInsideRef.current = false;
        };

        document.addEventListener("pointerdown", onPointerDown);
        return () => document.removeEventListener("pointerdown", onPointerDown);
    }, [onLeave]);

    return (
        <div
            ref={elementRef}
            className="z-dialog absolute link-editor"
            style={initialStyle}
            // React events also come from what the form renders in a portal, e.g. a drop-down.
            onPointerDownCapture={() => {
                isPressInsideRef.current = true;
            }}
        >
            <LinkForm linkData={newLinkData} onSave={onSave} removeLink={onCancel} isNewLink />
        </div>
    );
}
