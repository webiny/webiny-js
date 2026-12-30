import type React from "react";
import type { IWordDiffPart } from "./wordDiff.js";

/**
 * The layer the marks are in. `multiply` keeps the text below dark under a light colour. On a dark
 * background it would leave nothing of the colour, so there the marks are see-through instead.
 */
export const LAYER_CLASSES =
    "group/marks pointer-events-none absolute overflow-hidden mix-blend-multiply data-[dark=true]:mix-blend-normal";

/** The background of a marked word, the same in a text field and in rich text. */
export const MARK_CLASSES: Record<IWordDiffPart["kind"], string | undefined> = {
    same: undefined,
    added: "rounded-xs bg-success-subtle group-data-[dark=true]/marks:bg-success/40",
    removed: "rounded-xs bg-destructive-subtle group-data-[dark=true]/marks:bg-destructive/40"
};

/** A red line under a removed word, drawn inside it so it does not shift the text. */
export const REMOVED_UNDERLINE: React.CSSProperties = {
    boxShadow: "inset 0 -2px 0 var(--border-color-destructive-default)"
};
