import React from "react";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { cn } from "@webiny/admin-ui";
import type { FormModel } from "@webiny/app-admin";
import { FormFieldWrapper } from "@webiny/app-admin/features/formModel/createFieldRenderer.js";
import { ReactComponent as RestoreIcon } from "@webiny/icons/history.svg";
import type { EntryDiffKind } from "~/domain/contentEntry/diff/index.js";
import { CompareModeFeature } from "./feature.js";
import { useCompareHighlight } from "./CompareHighlightContext.js";
import type { ICompareHighlightContext } from "./CompareHighlightContext.js";

interface WrapperProps {
    field: FormModel.FieldVM;
    children?: React.ReactNode;
}

const KIND_CLASSES: Record<EntryDiffKind, string> = {
    changed: "bg-warning-subtle",
    added: "bg-success-subtle",
    removed: "bg-destructive-subtle",
    moved: ""
};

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

/**
 * Marks a field that changed, inside a `CompareHighlightProvider`, on either side of compare mode.
 * An edited field gets a yellow block, and on the open revision a button that restores it. The
 * field of the change last gone to gets an outline. With "Changed" on, a field with no change at,
 * inside or around it is not rendered.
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

        return (
            <div
                className={cn(
                    "-mx-sm rounded-md px-sm py-xs",
                    change && KIND_CLASSES[change],
                    active && "outline-2 outline-neutral-dark outline-solid"
                )}
                data-compare-change={change ?? "none"}
                data-compare-active={active || undefined}
            >
                <Original {...props} />
                <RestoreButton context={context} path={path} />
            </div>
        );
    });
});
