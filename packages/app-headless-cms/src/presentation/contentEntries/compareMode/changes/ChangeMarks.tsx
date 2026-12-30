import React from "react";
import { useMemo } from "react";
import { cn } from "@webiny/admin-ui";
import type { EntryDiffKind } from "~/domain/contentEntry/diff/index.js";
import type { ICompareHighlightContext } from "../CompareHighlightContext.js";
import { barKind } from "./fieldMarks.js";
import { editedChange } from "./fieldMarks.js";
import { markedText } from "./fieldMarks.js";
import { richTextMarks } from "./richTextDiff.js";
import type { IRichTextMarks } from "./richTextDiff.js";
import { RichTextMarks } from "./RichTextMarks.js";
import { TextMarks } from "./TextMarks.js";

/** The colour of the bar beside a changed field. */
const BAR_CLASSES: Record<EntryDiffKind, string> = {
    changed: "bg-warning",
    added: "bg-success",
    removed: "bg-destructive",
    moved: "bg-neutral-strong"
};

/** The marks of an edited rich text field, or `null` for any other field. */
const useRichTextMarks = (
    context: ICompareHighlightContext,
    path: string
): IRichTextMarks | null => {
    const change = editedChange(context, path);
    const richText = change?.field.type === "rich-text" ? change : null;
    const { side } = context;
    const before = richText?.baselineValue;
    const after = richText?.currentValue;
    return useMemo(() => {
        return richText ? richTextMarks(side, before, after) : null;
    }, [!!richText, side, before, after]);
};

interface ChangeMarksProps {
    context: ICompareHighlightContext;
    path: string;
    /** How the field changed, or `undefined` when it did not. */
    change: EntryDiffKind | undefined;
}

/**
 * The bar beside a changed field, and the colours on its changed words. It goes next to the field,
 * in an element that is `relative`.
 */
export const ChangeMarks = ({ context, path, change }: ChangeMarksProps) => {
    const richText = useRichTextMarks(context, path);
    const text = change ? markedText(context, path) : null;
    return (
        <>
            {change ? (
                <div
                    aria-hidden={true}
                    data-compare-bar={true}
                    className={cn(
                        "absolute top-xs bottom-xs left-[-4px] w-[4px] rounded-sm",
                        BAR_CLASSES[barKind(context, path, change)]
                    )}
                />
            ) : null}
            {text ? <TextMarks parts={text} /> : null}
            {richText ? <RichTextMarks marks={richText} /> : null}
        </>
    );
};
