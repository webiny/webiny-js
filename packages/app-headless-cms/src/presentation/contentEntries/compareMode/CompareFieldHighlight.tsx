import React from "react";
import { useEffect } from "react";
import { useRef } from "react";
import { useState } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { FormComponentLabel } from "@webiny/admin-ui";
import { cn } from "@webiny/admin-ui";
import type { FormModel } from "@webiny/app-admin";
import { FormFieldWrapper } from "@webiny/app-admin/features/formModel/createFieldRenderer.js";
import type { EntryDiffKind } from "~/domain/contentEntry/diff/index.js";
import { useCompareHighlight } from "./CompareHighlightContext.js";
import type { ICompareHighlightContext } from "./CompareHighlightContext.js";
import { diffWords } from "./changes/wordDiff.js";
import { Anchor } from "./align/Anchor.js";
import type { IWordDiffPart } from "./changes/wordDiff.js";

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

/** The changes at a field, for the overview ruler to find it. */
const changeIdsAt = (context: ICompareHighlightContext, path: string): string | undefined => {
    const ids = context.diff.changes
        .filter(change => {
            const at = context.side === "baseline" ? change.baselinePath : change.currentPath;
            return at === path;
        })
        .map(change => change.id);
    return ids.length > 0 ? ids.join(" ") : undefined;
};

/** Field types whose old value the baseline shows as text, with the removed words marked. */
const TEXT_TYPES = ["text", "long-text"];

interface IMarkedText {
    /**
     * The text in parts. On the baseline: kept words and words the open revision no longer has.
     * On the open revision: kept words and words it added.
     */
    parts: IWordDiffPart[];
    empty: boolean;
}

/**
 * The value of an edited text field on one side, with the words only that side has marked.
 * `null` when the field is not an edited text field on that side.
 */
const markedText = (context: ICompareHighlightContext, path: string): IMarkedText | null => {
    const { side, diff } = context;
    if (diff[side].get(path) !== "changed") {
        return null;
    }
    const change = diff.changes.find(item => {
        return (side === "baseline" ? item.baselinePath : item.currentPath) === path;
    });
    if (!change || !TEXT_TYPES.includes(change.field.type) || change.field.list) {
        return null;
    }
    const before = typeof change.baselineValue === "string" ? change.baselineValue : "";
    const after = typeof change.currentValue === "string" ? change.currentValue : "";
    const hidden = side === "baseline" ? "added" : "removed";
    const parts = diffWords(before, after).filter(part => part.kind !== hidden);
    return { parts, empty: (side === "baseline" ? before : after) === "" };
};

interface MarkedTextProps {
    label?: string;
    required?: boolean;
    text: IMarkedText;
    side: ICompareHighlightContext["side"];
    /** On the open revision, a click puts the field's input in place of the text. */
    onEdit?: () => void;
}

/**
 * A changed text field's value as text, in place of its input. The baseline shows it grey, with
 * the removed words underlined in red. The open revision shows it in an input's border, with the
 * added words in green.
 */
const MarkedText = ({ label, required, text, side, onEdit }: MarkedTextProps) => {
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
                    // The padding and border of an Input, so the text is as tall as the input it replaces.
                    "whitespace-pre-wrap rounded-md border-sm text-md",
                    "py-[calc(var(--padding-sm-plus)-(var(--border-width-sm)))] px-[calc(var(--padding-sm-extra)-(var(--border-width-sm)))]",
                    baseline
                        ? "border-transparent bg-neutral-disabled text-neutral-strong"
                        : "cursor-text border-neutral-muted bg-neutral-base text-neutral-strong"
                )}
            >
                {text.empty ? <span className={"text-neutral-muted"}>(empty)</span> : null}
                {text.parts.map((part, index) => {
                    if (part.kind === "removed") {
                        return (
                            <del
                                key={index}
                                className={
                                    "-mx-[2px] rounded-xs bg-destructive-subtle px-[2px] no-underline"
                                }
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
                                className={
                                    "-mx-[2px] rounded-xs bg-success-subtle px-[2px] no-underline"
                                }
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
 * A changed field gets a bar on its left in the colour of the change. An edited text field shows
 * its value as text with the words only that side has marked: removed words on the baseline,
 * added words on the open revision. A click on the open revision's text puts the input back.
 * With "Changed" on, a field with no change at, inside or around it is not rendered.
 */
export const CompareFieldHighlight = FormFieldWrapper.createDecorator(Original => {
    return createReactiveComponent(function CompareFieldHighlightWrapper(props: WrapperProps) {
        const context = useCompareHighlight();
        // An edited text field shows its marked text while focus is outside it. A click on the
        // text puts the input back and focuses it; leaving the field shows the text again.
        const [editing, setEditing] = useState(false);
        const ref = useRef<HTMLDivElement>(null);
        useEffect(() => {
            if (editing) {
                ref.current?.querySelector<HTMLElement>("input, textarea")?.focus();
            }
        }, [editing]);
        const onFocus = () => setEditing(true);
        const onBlur = (event: React.FocusEvent<HTMLDivElement>) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                setEditing(false);
            }
        };
        if (!context) {
            return <Original {...props} />;
        }

        const path = props.field.scopedName;
        if (context.changedOnly && !context.diff.touches(context.side, path)) {
            return null;
        }

        const change = context.diff.changeAt(context.side, path);
        const marked = change && !editing ? markedText(context, path) : null;

        // The same elements whether the field has changed or not, so the input is not mounted
        // again, and does not lose focus, when typing makes it a change or undoes one.
        return (
            <Anchor
                anchor={context.anchorKey(path)}
                data-compare-change-ids={change ? changeIdsAt(context, path) : undefined}
            >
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
                                BAR_CLASSES[change]
                            )}
                        />
                    ) : null}
                    {marked ? (
                        <MarkedText
                            label={props.field.label}
                            required={props.field.required}
                            text={marked}
                            side={context.side}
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
