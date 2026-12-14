import React from "react";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { cn } from "@webiny/admin-ui";
import type { FormModel } from "@webiny/app-admin";
import { FormFieldWrapper } from "@webiny/app-admin/features/formModel/createFieldRenderer.js";
import { ReactComponent as RestoreIcon } from "@webiny/icons/history.svg";
import type { EntryDiffKind } from "~/domain/contentEntry/diff/index.js";
import { CompareModeFeature } from "./feature.js";
import { useCompareHighlight } from "./CompareHighlightContext.js";
import type { ICompareHighlightContext } from "./CompareHighlightContext.js";
import { diffWords } from "./changes/wordDiff.js";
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

/** Field types whose old value the baseline shows as text, with the removed words marked. */
const TEXT_TYPES = ["text", "long-text"];

/** "Restore v1" on an edited field of the open revision. */
const RestoreButton = ({ context, path }: { context: ICompareHighlightContext; path: string }) => {
    const { presenter } = useFeature(CompareModeFeature);
    if (context.side !== "current" || context.diff.current.get(path) !== "changed") {
        return null;
    }
    const change = context.diff.changes.find(item => item.currentPath === path);
    if (!change || !presenter.canRestore(change)) {
        return null;
    }
    return (
        <div className={"mt-xs flex justify-end"}>
            <Button
                variant={"ghost"}
                size={"sm"}
                icon={<RestoreIcon />}
                text={`Restore ${context.baselineLabel || "baseline"}`}
                onClick={() => presenter.restore(change.id)}
                data-testid={"cms.compare.restore-field"}
            />
        </div>
    );
};

interface IMarkedText {
    /** The baseline text in parts: kept words, and words the open revision no longer has. */
    parts: IWordDiffPart[];
    empty: boolean;
}

/**
 * The baseline value of an edited text field, with the words the open revision no longer has
 * marked. `null` when the field is not an edited text field of the baseline.
 */
const markedBaselineText = (
    context: ICompareHighlightContext,
    path: string
): IMarkedText | null => {
    if (context.side !== "baseline" || context.diff.baseline.get(path) !== "changed") {
        return null;
    }
    const change = context.diff.changes.find(item => item.baselinePath === path);
    if (!change || !TEXT_TYPES.includes(change.field.type) || change.field.list) {
        return null;
    }
    const before = typeof change.baselineValue === "string" ? change.baselineValue : "";
    const after = typeof change.currentValue === "string" ? change.currentValue : "";
    const parts = diffWords(before, after).filter(part => part.kind !== "added");
    return { parts, empty: before === "" };
};

/** The baseline's old text, read-only, in place of the field's input. */
const MarkedText = ({ label, text }: { label?: string; text: IMarkedText }) => {
    return (
        <div data-compare-marked-text={true}>
            <Text as={"div"} size={"sm"} className={"mb-xs font-semibold text-neutral-primary"}>
                {label}
            </Text>
            <div
                className={
                    "min-h-[38px] whitespace-pre-wrap rounded-md border-sm border-neutral-muted bg-neutral-light px-sm-extra py-xs-plus text-md text-neutral-primary"
                }
            >
                {text.empty ? <span className={"text-neutral-muted"}>(empty)</span> : null}
                {text.parts.map((part, index) =>
                    part.kind === "removed" ? (
                        <del
                            key={index}
                            className={"rounded-xs bg-destructive-subtle decoration-destructive"}
                        >
                            {part.text}
                        </del>
                    ) : (
                        <span key={index}>{part.text}</span>
                    )
                )}
            </div>
        </div>
    );
};

/**
 * Marks a field that changed, inside a `CompareHighlightProvider`, on either side of compare mode.
 * A changed field gets a bar on its left in the colour of the change. The field of the change last
 * gone to gets a light grey row. On the baseline, an edited text field shows its old value with the
 * removed words marked. On the open revision, an edited field gets a button that restores it. With
 * "Changed" on, a field with no change at, inside or around it is not rendered.
 */
export const CompareFieldHighlight = FormFieldWrapper.createDecorator(Original => {
    return createReactiveComponent(function CompareFieldHighlightWrapper(props: WrapperProps) {
        const context = useCompareHighlight();
        if (!context) {
            return <Original {...props} />;
        }

        const path = props.field.scopedName;
        if (context.changedOnly && !context.diff.touches(context.side, path)) {
            return null;
        }

        const change = context.diff.changeAt(context.side, path);
        const active = context.activePath === path;
        if (!change && !active) {
            return <Original {...props} />;
        }

        const marked = markedBaselineText(context, path);

        return (
            <div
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
                            BAR_CLASSES[change]
                        )}
                    />
                ) : null}
                {marked ? (
                    <MarkedText label={props.field.label} text={marked} />
                ) : (
                    <Original {...props} />
                )}
                <RestoreButton context={context} path={path} />
            </div>
        );
    });
});
