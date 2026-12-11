import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { cn } from "@webiny/admin-ui";
import type { FormModel } from "@webiny/app-admin";
import { FormFieldWrapper } from "@webiny/app-admin/features/formModel/createFieldRenderer.js";
import { useCompareHighlight } from "./CompareHighlightContext.js";
import type { ICompareHighlightContext } from "./CompareHighlightContext.js";
import { valueText } from "./changes/valueText.js";

interface WrapperProps {
    field: FormModel.FieldVM;
    children?: React.ReactNode;
}

/** Field types that show their old value under the field. Objects show changes inside instead. */
const NESTED_TYPES = ["object", "dynamicZone"];

/** How long the old value under a field gets before it is cut. */
const OLD_VALUE_LENGTH = 120;

/** "In v1: old value" under an edited field of the open revision. */
const OldValue = ({ context, path }: { context: ICompareHighlightContext; path: string }) => {
    if (context.side !== "current" || context.diff.current.get(path) !== "changed") {
        return null;
    }
    const change = context.diff.changes.find(item => item.currentPath === path);
    if (!change || NESTED_TYPES.includes(change.field.type)) {
        return null;
    }
    let text = valueText(change.field, change.baselineValue).replace(/\s+/g, " ");
    if (text.length > OLD_VALUE_LENGTH) {
        text = `${text.slice(0, OLD_VALUE_LENGTH - 1)}…`;
    }
    return (
        <div className={"mt-xs text-sm text-neutral-strong"} data-compare-old-value={true}>
            {`In ${context.baselineLabel || "the baseline"}: `}
            {text ? (
                <span className={"rounded-xs bg-destructive-subtle line-through decoration-1"}>
                    {text}
                </span>
            ) : (
                <span className={"text-neutral-muted"}>(empty)</span>
            )}
        </div>
    );
};

/**
 * Puts a bar beside a field that changed, inside a `CompareHighlightProvider`, and the old value
 * under an edited one. The field the changes panel went to gets an outline.
 */
export const CompareFieldHighlight = FormFieldWrapper.createDecorator(Original => {
    return createReactiveComponent(function CompareFieldHighlightWrapper(props: WrapperProps) {
        const context = useCompareHighlight();
        if (!context) {
            return <Original {...props} />;
        }

        const path = props.field.scopedName;
        const change = context.diff.changeAt(context.side, path);
        const active = context.activePath === path;
        if (!change && !active) {
            return <Original {...props} />;
        }

        return (
            <div
                className={cn(
                    "relative",
                    active && "rounded-md outline-2 outline-offset-4 outline-warning outline-solid"
                )}
                data-compare-change={change ?? "none"}
                data-compare-active={active || undefined}
            >
                {change ? (
                    <div
                        aria-hidden={true}
                        className={
                            "absolute top-0 bottom-0 left-[-12px] w-[3px] rounded-full bg-warning"
                        }
                    />
                ) : null}
                <Original {...props} />
                <OldValue context={context} path={path} />
            </div>
        );
    });
});
