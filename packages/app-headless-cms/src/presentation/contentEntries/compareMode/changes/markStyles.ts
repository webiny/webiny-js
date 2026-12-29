import type React from "react";
import type { IWordDiffPart } from "./wordDiff.js";

/** The background of a marked word, the same in a text field and in rich text. */
export const MARK_CLASSES: Record<IWordDiffPart["kind"], string | undefined> = {
    same: undefined,
    added: "rounded-xs bg-success-subtle",
    removed: "rounded-xs bg-destructive-subtle"
};

/** A red line under a removed word, drawn inside it so it does not shift the text. */
export const REMOVED_UNDERLINE: React.CSSProperties = {
    boxShadow: "inset 0 -2px 0 var(--border-color-destructive-default)"
};
