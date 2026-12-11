import React from "react";
import { cn } from "@webiny/admin-ui";
import type { EntryDiffKind } from "~/domain/contentEntry/diff/index.js";

export const CHANGE_KIND_LABELS: Record<EntryDiffKind, string> = {
    changed: "Edited",
    added: "Added",
    removed: "Removed",
    moved: "Moved"
};

const KIND_CLASSES: Record<EntryDiffKind, string> = {
    changed: "bg-warning-subtle",
    added: "bg-success-subtle",
    removed: "bg-destructive-subtle",
    moved: "bg-neutral-light"
};

interface ChangeKindTagProps {
    kind: EntryDiffKind;
    /** Replaces the kind's own label, like "2 edits". */
    text?: string;
    className?: string;
}

/** A small label in the colour of a change kind: edited, added, removed or moved. */
export const ChangeKindTag = ({ kind, text, className }: ChangeKindTagProps) => {
    return (
        <span
            data-change-tag={kind}
            className={cn(
                "inline-flex shrink-0 items-center rounded-sm px-xs text-xs font-normal leading-5 text-neutral-primary",
                KIND_CLASSES[kind],
                className
            )}
        >
            {text ?? CHANGE_KIND_LABELS[kind]}
        </span>
    );
};
