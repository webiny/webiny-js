import type { EntryDiffKind } from "~/domain/contentEntry/diff/index.js";
import { EntryDiff } from "~/domain/contentEntry/diff/index.js";
import type { IFieldVM } from "@webiny/app-admin";
import type { IOpenStateKey } from "@webiny/app-admin";
import type { ICompareHighlightContext } from "../CompareHighlightContext.js";
import { diffWords } from "./wordDiff.js";
import { isEmptyRichText } from "./richTextDiff.js";
import type { IWordDiffPart } from "./wordDiff.js";

/** The diff and the side a field is marked on. */
type IMarkContext = Pick<ICompareHighlightContext, "diff" | "side">;

/** Field types whose old value the baseline shows as text, with the removed words marked. */
const TEXT_TYPES = ["text", "long-text"];

export interface IMarkedText {
    /**
     * The text in parts. On the baseline: kept words and words the open revision no longer has.
     * On the open revision: kept words and words it added.
     */
    parts: IWordDiffPart[];
    empty: boolean;
}

/** The change of a field whose own value was edited, as one side has it. */
export const fieldChange = (context: IMarkContext, path: string) => {
    const { side, diff } = context;
    if (diff[side].get(path) !== "changed") {
        return null;
    }
    const change = diff.changes.find(item => {
        return (side === "baseline" ? item.baselinePath : item.currentPath) === path;
    });
    return change ?? null;
};

/** The change of a field that is not a list and was edited, as one side has it. */
export const editedChange = (context: IMarkContext, path: string) => {
    const change = fieldChange(context, path);
    return change && !change.field.list ? change : null;
};

/**
 * The kind the bar shows. An edited field that had no value in the baseline was added, and one
 * that has no value in the open revision was removed.
 */
export const barKind = (context: IMarkContext, path: string, kind: EntryDiffKind) => {
    const change = kind === "changed" ? fieldChange(context, path) : null;
    if (!change) {
        return kind;
    }
    const empty = (value: unknown) => {
        return change.field.type === "rich-text"
            ? isEmptyRichText(value)
            : EntryDiff.isEmpty(value);
    };
    if (empty(change.baselineValue)) {
        return "added";
    }
    if (empty(change.currentValue)) {
        return "removed";
    }
    return kind;
};

/**
 * The value of an edited text field on one side, with the words only that side has marked.
 * `null` when the field is not an edited text field on that side.
 */
export const markedText = (context: IMarkContext, path: string): IMarkedText | null => {
    const { side } = context;
    const change = editedChange(context, path);
    if (!change || !TEXT_TYPES.includes(change.field.type)) {
        return null;
    }
    /*
     * A field with predefined values keeps its select box, radio buttons or checkboxes, so the
     * option labels stay on screen.
     */
    if (change.field.predefinedValues?.enabled) {
        return null;
    }
    const before = typeof change.baselineValue === "string" ? change.baselineValue : "";
    const after = typeof change.currentValue === "string" ? change.currentValue : "";
    const hidden = side === "baseline" ? "added" : "removed";
    const parts = diffWords(before, after).filter(part => part.kind !== hidden);
    return { parts, empty: (side === "baseline" ? before : after) === "" };
};

/** The rows `TextareaRenderer` gives a textarea when the field does not set them. */
const DEFAULT_TEXTAREA_ROWS = 5;

/**
 * The rows of the textarea a field is edited in, so the marked text can be as tall. `null` for a
 * field with a single line input.
 */
export const textareaRows = (
    field: Pick<IFieldVM, "renderer" | "rendererSettings">
): number | null => {
    if (field.renderer !== "textarea") {
        return null;
    }
    const rows = field.rendererSettings?.rows;
    return typeof rows === "number" ? rows : DEFAULT_TEXTAREA_ROWS;
};

/**
 * Whether a collapsible part starts open in compare mode: an object or a dynamic zone with a
 * change inside does, so the change is on screen. List items keep their tags and stay as they
 * are. `undefined` leaves the part's own default.
 */
export const startsOpen = (context: IMarkContext, key: IOpenStateKey): true | undefined => {
    if (key.part === "item" || !key.field) {
        return undefined;
    }
    return context.diff.touches(context.side, key.field.scopedName) ? true : undefined;
};
