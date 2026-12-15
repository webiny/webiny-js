import React from "react";
import { useEffect } from "react";
import { useRef } from "react";
import { useState } from "react";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { IconButton } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { cn } from "@webiny/admin-ui";
import type { FormModel } from "@webiny/app-admin";
import { FormFieldWrapper } from "@webiny/app-admin/features/formModel/createFieldRenderer.js";
import { ReactComponent as RestoreIcon } from "@webiny/icons/history.svg";
import type { EntryDiffKind } from "~/domain/contentEntry/diff/index.js";
import type { IEntryChange } from "~/domain/contentEntry/diff/index.js";
import { CompareModeFeature } from "./feature.js";
import { useCompareHighlight } from "./CompareHighlightContext.js";
import type { ICompareHighlightContext } from "./CompareHighlightContext.js";
import { diffWords } from "./changes/wordDiff.js";
import { Anchor } from "./align/Anchor.js";
import { ViewedToggle } from "./ViewedToggle.js";
import { LabelActionsBox, LabelActionsProvider } from "./CompareLabelActions.js";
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

/** The edited field of the open revision at `path`, which gets "Viewed" and "Restore". */
const actionableChange = (context: ICompareHighlightContext, path: string) => {
    if (context.side !== "current" || context.diff.current.get(path) !== "changed") {
        return null;
    }
    return context.diff.changes.find(item => item.currentPath === path) ?? null;
};

/** "Viewed" and "Restore v1", small, for the label row of an edited field. */
const FieldActions = createReactiveComponent(
    ({ change, baselineLabel }: { change: IEntryChange; baselineLabel: string }) => {
        const { presenter } = useFeature(CompareModeFeature);
        const restore = `Restore ${baselineLabel || "baseline"}`;
        return (
            <>
                <ViewedToggle change={change} compact={true} />
                {presenter.canRestore(change) ? (
                    <IconButton
                        variant={"ghost"}
                        size={"xs"}
                        icon={<RestoreIcon />}
                        title={restore}
                        aria-label={restore}
                        onClick={() => presenter.restore(change.id)}
                        data-testid={"cms.compare.restore-field"}
                    />
                ) : null}
            </>
        );
    }
);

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
    text: IMarkedText;
    side: ICompareHighlightContext["side"];
    /** On the open revision, a click puts the field's input in place of the text. */
    onEdit?: () => void;
    /** "Viewed" and "Restore", at the end of the label row. */
    actions?: React.ReactNode;
}

/**
 * A changed text field's value as text, in place of its input. The baseline shows it grey, with
 * the removed words underlined in red. The open revision shows it in an input's border, with the
 * added words in green.
 */
const MarkedText = ({ label, text, side, onEdit, actions }: MarkedTextProps) => {
    const baseline = side === "baseline";
    return (
        <div data-compare-marked-text={side}>
            <div className={"mb-xs flex items-center gap-sm"}>
                <Text
                    as={"div"}
                    size={"sm"}
                    className={"min-w-0 flex-1 font-semibold text-neutral-primary"}
                >
                    {label}
                </Text>
                {actions ? <LabelActionsBox>{actions}</LabelActionsBox> : null}
            </div>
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
                    "min-h-[38px] whitespace-pre-wrap rounded-md px-sm-extra py-xs-plus text-md",
                    baseline
                        ? "bg-neutral-disabled text-neutral-strong"
                        : "cursor-text border-sm border-neutral-muted bg-neutral-base text-neutral-primary"
                )}
            >
                {text.empty ? <span className={"text-neutral-muted"}>(empty)</span> : null}
                {text.parts.map((part, index) => {
                    if (part.kind === "removed") {
                        return (
                            <del
                                key={index}
                                className={"rounded-xs bg-destructive-subtle px-[2px] no-underline"}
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
                                className={"rounded-xs bg-success-subtle px-[2px] no-underline"}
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
 * A changed field gets a bar on its left in the colour of the change, grey once it is viewed. The
 * field of the change last gone to gets a light grey row. An edited text field shows its value as
 * text with the words only that side has marked: removed words on the baseline, added words on
 * the open revision. A click on the open revision's text puts the input back. An edited field
 * there also gets "Viewed" and "Restore" at the end of its label row, without adding height.
 * With "Changed" on, a field with no change at, inside or around it is not rendered.
 */
export const CompareFieldHighlight = FormFieldWrapper.createDecorator(Original => {
    return createReactiveComponent(function CompareFieldHighlightWrapper(props: WrapperProps) {
        const context = useCompareHighlight();
        // An edited text field on the open revision shows its marked text until it is clicked.
        const [editing, setEditing] = useState(false);
        const ref = useRef<HTMLDivElement>(null);
        useEffect(() => {
            if (editing) {
                ref.current?.querySelector<HTMLElement>("input, textarea")?.focus();
            }
        }, [editing]);
        if (!context) {
            return <Original {...props} />;
        }

        const path = props.field.scopedName;
        if (context.changedOnly && !context.diff.touches(context.side, path)) {
            return null;
        }

        const change = context.diff.changeAt(context.side, path);
        const active = context.activePath === path;
        const anchor = context.anchorKey(path);
        if (!change && !active) {
            return (
                <Anchor anchor={anchor}>
                    <Original {...props} />
                </Anchor>
            );
        }

        const marked = editing ? null : markedText(context, path);
        const actionable = actionableChange(context, path);
        const actions = actionable ? (
            <FieldActions change={actionable} baselineLabel={context.baselineLabel} />
        ) : null;

        return (
            <Anchor anchor={anchor} data-compare-change-ids={changeIdsAt(context, path)}>
                <div
                    ref={ref}
                    className={cn(
                        "relative -mx-sm rounded-md px-sm py-xs",
                        active && "bg-neutral-light"
                    )}
                    data-compare-change={change ?? "none"}
                    data-compare-active={active || undefined}
                >
                    {change ? (
                        <div
                            aria-hidden={true}
                            className={cn(
                                "absolute top-xs bottom-xs left-[-4px] w-[3px] rounded-full",
                                context.isViewedAt(path) ? "bg-neutral-muted" : BAR_CLASSES[change]
                            )}
                        />
                    ) : null}
                    {marked ? (
                        <MarkedText
                            label={props.field.label}
                            text={marked}
                            side={context.side}
                            onEdit={context.side === "current" ? () => setEditing(true) : undefined}
                            actions={actions}
                        />
                    ) : (
                        <LabelActionsProvider actions={actions}>
                            <Original {...props} />
                        </LabelActionsProvider>
                    )}
                </div>
            </Anchor>
        );
    });
});
