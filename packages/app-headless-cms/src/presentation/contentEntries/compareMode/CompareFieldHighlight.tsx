import React from "react";
import { useEffect } from "react";
import { useMemo } from "react";
import { useRef } from "react";
import { useState } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { FormComponentLabel } from "@webiny/admin-ui";
import { cn } from "@webiny/admin-ui";
import type { FormModel } from "@webiny/app-admin";
import { FormFieldWrapper } from "@webiny/app-admin/features/formModel/createFieldRenderer.js";
import type { EntryDiffKind } from "~/domain/contentEntry/diff/index.js";
import { barKind } from "./changes/fieldMarks.js";
import { editedChange } from "./changes/fieldMarks.js";
import { markedText } from "./changes/fieldMarks.js";
import { textareaRows } from "./changes/fieldMarks.js";
import type { IMarkedText } from "./changes/fieldMarks.js";
import { useCompareHighlight } from "./CompareHighlightContext.js";
import type { ICompareHighlightContext } from "./CompareHighlightContext.js";
import { Anchor } from "./align/Anchor.js";
import { richTextMarks } from "./changes/richTextDiff.js";
import { setRichTextHighlights } from "./changes/richTextHighlights.js";
import { clearRichTextHighlights } from "./changes/richTextHighlights.js";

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

/** A red line under a removed word, drawn inside it so it does not shift the text. */
const REMOVED_UNDERLINE: React.CSSProperties = {
    boxShadow: "inset 0 -2px 0 var(--border-color-destructive-default)"
};

/**
 * Marks the words only this side of an edited rich text field has, in its editor inside `ref`.
 * The editor is not replaced, so the marks stay while typing and follow the text as it changes.
 */
const useRichTextMarks = (
    ref: React.RefObject<HTMLDivElement | null>,
    context: ICompareHighlightContext | null,
    path: string
) => {
    const change = context ? editedChange(context, path) : null;
    const richText = change?.field.type === "rich-text" ? change : null;
    const side = context?.side ?? "current";
    const before = richText?.baselineValue;
    const after = richText?.currentValue;
    const marks = useMemo(() => {
        return richText ? richTextMarks(side, before, after) : null;
    }, [!!richText, side, before, after]);

    const owner = useRef({}).current;
    useEffect(() => {
        const wrapper = ref.current;
        if (!marks || !wrapper) {
            return;
        }
        // The editor draws its text after it mounts, and again on every edit.
        const apply = () => {
            const root = wrapper.querySelector<HTMLElement>("[data-lexical-editor]");
            setRichTextHighlights(owner, root, marks);
        };
        apply();
        const observer = new MutationObserver(apply);
        observer.observe(wrapper, { childList: true, subtree: true, characterData: true });
        return () => {
            observer.disconnect();
            clearRichTextHighlights(owner);
        };
    }, [marks]);
};

/** As tall as a Textarea with this many rows: its lines, its padding and border, at least 80px. */
const textareaHeight = (rows: number): React.CSSProperties => ({
    minHeight: `max(80px, calc(${rows}lh + 2 * (var(--padding-sm-plus) + var(--border-width-sm))))`
});

interface MarkedTextProps {
    label?: string;
    required?: boolean;
    text: IMarkedText;
    side: ICompareHighlightContext["side"];
    /** The rows of the textarea the text stands in for, or `null` for a single line input. */
    rows: number | null;
    /** On the open revision, a click puts the field's input in place of the text. */
    onEdit?: () => void;
}

/**
 * A changed text field's value as text, in place of its input. The baseline shows it grey, with
 * the removed words underlined in red. The open revision shows it in an input's border, with the
 * added words in green.
 */
const MarkedText = ({ label, required, text, side, rows, onEdit }: MarkedTextProps) => {
    const baseline = side === "baseline";
    return (
        <div data-compare-marked-text={side}>
            <FormComponentLabel text={label} required={required} />
            <div
                role={onEdit ? "button" : undefined}
                tabIndex={onEdit ? 0 : undefined}
                onClick={onEdit}
                onKeyDown={event => {
                    if (onEdit && (event.key === "Enter" || event.key === " ")) {
                        event.preventDefault();
                        onEdit();
                    }
                }}
                className={cn(
                    "whitespace-pre-wrap rounded-md border-sm text-md",
                    // The padding of the Input or Textarea it replaces, so the text does not move.
                    rows === null
                        ? "py-[calc(var(--padding-sm-plus)-(var(--border-width-sm)))] px-[calc(var(--padding-sm-extra)-(var(--border-width-sm)))]"
                        : "px-sm-extra py-sm-plus",
                    baseline
                        ? "border-transparent bg-neutral-disabled text-neutral-strong"
                        : "cursor-text border-neutral-muted bg-neutral-base text-neutral-strong"
                )}
                style={rows === null ? undefined : textareaHeight(rows)}
            >
                {text.empty ? <span className={"text-neutral-muted"}>(empty)</span> : null}
                {text.parts.map((part, index) => {
                    if (part.kind === "removed") {
                        return (
                            <del
                                key={index}
                                className={"rounded-xs bg-destructive-subtle no-underline"}
                                style={REMOVED_UNDERLINE}
                            >
                                {part.text}
                            </del>
                        );
                    }
                    if (part.kind === "added") {
                        return (
                            <ins
                                key={index}
                                className={"rounded-xs bg-success-subtle no-underline"}
                            >
                                {part.text}
                            </ins>
                        );
                    }
                    return <span key={index}>{part.text}</span>;
                })}
            </div>
        </div>
    );
};

/**
 * Marks a field on either side of compare mode, inside a `CompareHighlightProvider`. Every field
 * is an anchor the two sides line up at.
 *
 * A changed field gets a bar on its left in the colour of the change: a field that gained a value
 * is added and one that lost it is removed. An edited text field shows
 * its value as text with the words only that side has marked: removed words on the baseline,
 * added words on the open revision. A click on the open revision's text puts the input back.
 * An edited rich text field keeps its editor, and its words are marked in the editor.
 * With "Changed" on, a field with no change at, inside or around it is not rendered.
 */
export const CompareFieldHighlight = FormFieldWrapper.createDecorator(Original => {
    return createReactiveComponent(function CompareFieldHighlightWrapper(props: WrapperProps) {
        const context = useCompareHighlight();
        /*
         * An edited text field shows its marked text while focus is outside it. A click on the
         * text puts the input back and focuses it; leaving the field shows the text again.
         */
        const [editing, setEditing] = useState(false);
        const ref = useRef<HTMLDivElement>(null);
        useEffect(() => {
            const wrapper = ref.current;
            /*
             * Only a click on the marked text needs the input focused. Focus that is already
             * inside, like a click on a field nested in this one, stays where it went.
             */
            if (editing && wrapper && !wrapper.contains(document.activeElement)) {
                wrapper.querySelector<HTMLElement>("input, textarea")?.focus();
            }
        }, [editing]);
        const onFocus = () => setEditing(true);
        const onBlur = (event: React.FocusEvent<HTMLDivElement>) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                setEditing(false);
            }
        };
        const path = props.field.scopedName;
        useRichTextMarks(ref, context, path);
        if (!context) {
            return <Original {...props} />;
        }

        if (context.changedOnly && !context.diff.touches(context.side, path)) {
            return null;
        }

        const change = context.diff.changeAt(context.side, path);
        const marked = change && !editing ? markedText(context, path) : null;

        /*
         * The same elements whether the field has changed or not, so the input is not mounted
         * again, and does not lose focus, when typing makes it a change or undoes one.
         */
        return (
            <Anchor anchor={context.anchorKey(path)}>
                <div
                    ref={ref}
                    className={"relative -mx-sm -my-xs rounded-md px-sm py-xs"}
                    data-compare-change={change ?? undefined}
                    onFocus={onFocus}
                    onBlur={onBlur}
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
                    {marked ? (
                        <MarkedText
                            label={props.field.label}
                            required={props.field.required}
                            text={marked}
                            side={context.side}
                            rows={textareaRows(props.field)}
                            onEdit={context.side === "current" ? () => setEditing(true) : undefined}
                        />
                    ) : (
                        <Original {...props} />
                    )}
                </div>
            </Anchor>
        );
    });
});
