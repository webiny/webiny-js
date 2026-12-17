import React from "react";
import { useState } from "react";
import { Button } from "@webiny/admin-ui";
import { TextareaPrimitive } from "@webiny/admin-ui";
import { ReactComponent as SendIcon } from "@webiny/icons/arrow_upward.svg";

export interface ChatComposerProps {
    placeholder: string;
    busy: boolean;
    /** No question can be asked, such as with no model set. The placeholder says why. */
    disabled?: boolean;
    /** What is answering, e.g. "AI assistant · claude-sonnet-4-5". */
    assistantLabel: string;
    onAsk: (question: string) => void;
    /**
     * Takes files the user drops on the question box or pastes into it. Absent, the box ignores
     * them, and a dropped file does what the browser does with it.
     */
    onFiles?: (files: File[]) => void;
}

/** Whether a drag carries files, rather than text or a link. */
const carriesFiles = (event: React.DragEvent): boolean => {
    return Array.from(event.dataTransfer.types).includes("Files");
};

/**
 * Where the next question is typed. Enter asks, Shift+Enter starts a new line.
 *
 * The draft is the one piece of state here, and it is purely the input's: nothing else reads it
 * until it is asked.
 */
export const ChatComposer = ({
    placeholder,
    busy,
    disabled,
    assistantLabel,
    onAsk,
    onFiles
}: ChatComposerProps) => {
    const [draft, setDraft] = useState("");
    const [dragging, setDragging] = useState(false);
    const canAsk = !busy && !disabled && draft.trim().length > 0;

    const ask = () => {
        if (!canAsk) {
            return;
        }
        onAsk(draft);
        setDraft("");
    };

    /*
     * Enter while an input method is composing (Japanese, Chinese, Korean) confirms the candidate
     * characters, so it must not send a half-written question.
     */
    const onKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            ask();
        }
    };

    // Text pastes as usual. Only a paste that holds files, such as a copied screenshot, is taken.
    const onPaste = (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
        const files = Array.from(event.clipboardData.files);
        if (!onFiles || files.length === 0) {
            return;
        }
        event.preventDefault();
        onFiles(files);
    };

    const onDragOver = (event: React.DragEvent<HTMLTextAreaElement>) => {
        if (!onFiles || !carriesFiles(event)) {
            return;
        }
        // Without this the browser opens the file instead of dropping it here.
        event.preventDefault();
        setDragging(true);
    };

    const onDrop = (event: React.DragEvent<HTMLTextAreaElement>) => {
        setDragging(false);
        const files = Array.from(event.dataTransfer.files);
        if (!onFiles || files.length === 0) {
            return;
        }
        event.preventDefault();
        onFiles(files);
    };

    const placeholderNow = dragging ? "Drop the files to attach them" : placeholder;

    return (
        <>
            <TextareaPrimitive
                autoFocus
                rows={2}
                size="md"
                disabled={disabled}
                aria-label={placeholder}
                value={draft}
                forwardEventOnChange
                onChange={event => setDraft(event.target.value)}
                onKeyDown={onKeyDown}
                onPaste={onPaste}
                onDragOver={onDragOver}
                onDragLeave={() => setDragging(false)}
                onDrop={onDrop}
                placeholder={placeholderNow}
                spellCheck={false}
                className={dragging ? "resize-none border-accent-default" : "resize-none"}
            />
            <div className="flex items-center justify-end">
                <Button
                    variant="primary"
                    size="sm"
                    text="Send"
                    icon={<SendIcon />}
                    iconPosition="end"
                    disabled={!canAsk}
                    onClick={ask}
                />
            </div>
            <div className="flex text-sm text-neutral-strong">
                <span className="flex-1">↵ to send · Shift + ↵ for a new line</span>
                <span>{assistantLabel}</span>
            </div>
        </>
    );
};
