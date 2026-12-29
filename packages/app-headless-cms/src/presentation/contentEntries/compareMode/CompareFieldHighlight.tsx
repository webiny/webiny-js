import React from "react";
import { useMemo } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { cn } from "@webiny/admin-ui";
import type { FormModel } from "@webiny/app-admin";
import { FormFieldWrapper } from "@webiny/app-admin/features/formModel/createFieldRenderer.js";
import type { EntryDiffKind } from "~/domain/contentEntry/diff/index.js";
import { barKind } from "./changes/fieldMarks.js";
import { editedChange } from "./changes/fieldMarks.js";
import { markedText } from "./changes/fieldMarks.js";
import { useCompareHighlight } from "./CompareHighlightContext.js";
import type { ICompareHighlightContext } from "./CompareHighlightContext.js";
import { TextMarks } from "./changes/TextMarks.js";
import { Anchor } from "./align/Anchor.js";
import { richTextMarks } from "./changes/richTextDiff.js";
import type { IRichTextMarks } from "./changes/richTextDiff.js";
import { RichTextMarks } from "./changes/RichTextMarks.js";

interface WrapperProps {
    field: FormModel.FieldVM;
    children?: React.ReactNode;
}

/** The colour of the bar beside a changed field. */
const BAR_CLASSES: Record<EntryDiffKind, string> = {
    changed: "bg-warning",
    added: "bg-success",
    removed: "bg-destructive",
    moved: "bg-neutral-strong"
};

/** The marks of an edited rich text field, or `null` for any other field. */
const useRichTextMarks = (
    context: ICompareHighlightContext | null,
    path: string
): IRichTextMarks | null => {
    const change = context ? editedChange(context, path) : null;
    const richText = change?.field.type === "rich-text" ? change : null;
    const side = context?.side ?? "current";
    const before = richText?.baselineValue;
    const after = richText?.currentValue;
    return useMemo(() => {
        return richText ? richTextMarks(side, before, after) : null;
    }, [!!richText, side, before, after]);
};

/**
 * Marks a field on either side of compare mode, inside a `CompareHighlightProvider`. Every field
 * is an anchor the two sides line up at.
 *
 * A changed field gets a bar on its left in the colour of the change: a field that gained a value
 * is added and one that lost it is removed. An edited text field has the words only that side has
 * marked: removed words on the baseline, added words on the open revision. The field keeps its own
 * input or editor, and the marks are painted over it.
 * With "Changed" on, a field with no change at, inside or around it is not rendered.
 */
export const CompareFieldHighlight = FormFieldWrapper.createDecorator(Original => {
    return createReactiveComponent(function CompareFieldHighlightWrapper(props: WrapperProps) {
        const context = useCompareHighlight();
        const path = props.field.scopedName;
        const richText = useRichTextMarks(context, path);
        if (!context) {
            return <Original {...props} />;
        }

        if (context.changedOnly && !context.diff.touches(context.side, path)) {
            return null;
        }

        const change = context.diff.changeAt(context.side, path);
        const marked = change ? markedText(context, path) : null;

        /*
         * The same elements whether the field has changed or not, so the input is not mounted
         * again, and does not lose focus, when typing makes it a change or undoes one.
         */
        return (
            <Anchor anchor={context.anchorKey(path)}>
                <div
                    className={"relative -mx-sm -my-xs rounded-md px-sm py-xs"}
                    data-compare-change={change ?? undefined}
                >
                    {change ? (
                        <div
                            aria-hidden={true}
                            className={cn(
                                "absolute top-xs bottom-xs left-[-4px] w-[4px] rounded-sm",
                                BAR_CLASSES[barKind(context, path, change)]
                            )}
                        />
                    ) : null}
                    <Original {...props} />
                    {marked ? <TextMarks parts={marked} /> : null}
                    {richText ? <RichTextMarks marks={richText} /> : null}
                </div>
            </Anchor>
        );
    });
});
