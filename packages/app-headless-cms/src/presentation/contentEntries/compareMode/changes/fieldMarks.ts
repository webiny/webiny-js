import type { EntryDiffKind } from "~/domain/contentEntry/diff/index.js";
import { EntryDiff } from "~/domain/contentEntry/diff/index.js";
import type { IOpenStateKey } from "@webiny/app-admin";
import type { ICompareHighlightContext } from "../CompareHighlightContext.js";
import { diffWords } from "./wordDiff.js";
import { isEmptyRichText } from "./richTextDiff.js";
import type { IWordDiffPart } from "./wordDiff.js";

/** The diff and the side a field is marked on. */
type IMarkContext = Pick<ICompareHighlightContext, "diff" | "side">;

/** Field types whose changed words are marked in their input. */
const TEXT_TYPES = ["text", "long-text"];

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

/** Line breaks as an input has them: a browser turns the others into `\n`. */
const inputText = (value: unknown): string => {
    return typeof value === "string" ? value.replace(/\r\n?/g, "\n") : "";
};

/**
 * The value of an edited text field on one side, in parts. On the baseline: kept words and words
 * the open revision no longer has. On the open revision: kept words and words it added. `null`
 * when the field is not an edited text field on that side.
 */
export const markedText = (context: IMarkContext, path: string): IWordDiffPart[] | null => {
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
    const before = inputText(change.baselineValue);
    const after = inputText(change.currentValue);
    const hidden = side === "baseline" ? "added" : "removed";
    return diffWords(before, after).filter(part => part.kind !== hidden);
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
