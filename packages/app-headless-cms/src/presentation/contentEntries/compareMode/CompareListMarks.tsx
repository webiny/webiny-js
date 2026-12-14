import React from "react";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { cn } from "@webiny/admin-ui";
import { ReactComponent as RestoreIcon } from "@webiny/icons/history.svg";
import { ListAfterItems, ListItemMeta } from "@webiny/app-admin/features/formModel/ListSlots.js";
import type {
    ListAfterItemsProps,
    ListItemMetaProps
} from "@webiny/app-admin/features/formModel/ListSlots.js";
import type { IEntryChange } from "~/domain/contentEntry/diff/index.js";
import { CompareModeFeature } from "./feature.js";
import { useCompareHighlight } from "./CompareHighlightContext.js";
import { ChangeKindTag } from "./changes/ChangeKindTag.js";
import { childFields, itemSummary } from "./changes/valueText.js";

/**
 * Tags beside the title of a list item: "Added", "Moved" or "2 edits" on the open revision, and
 * "Removed", "Moved" or "2 edits" on the baseline.
 */
export const CompareListItemMeta = ListItemMeta.createDecorator(Original => {
    return createReactiveComponent(function CompareListItemMeta(props: ListItemMetaProps) {
        const context = useCompareHighlight();
        if (!context) {
            return <Original {...props} />;
        }
        const path = `${props.field.scopedName}.${props.index}`;
        const kind = context.diff[context.side].get(path);
        const edits =
            context.side === "current"
                ? context.diff.changesInside(path).length
                : context.diff.baselineChangesInside(path).length;

        let tags: React.ReactNode = null;
        if (kind === "added" || kind === "removed" || (kind === "changed" && edits === 0)) {
            tags = <ChangeKindTag kind={kind} />;
        } else if (kind === "moved" || edits > 0) {
            tags = (
                <>
                    {kind === "moved" ? <ChangeKindTag kind={"moved"} /> : null}
                    {edits > 0 ? (
                        <ChangeKindTag
                            kind={"changed"}
                            text={edits === 1 ? "1 edit" : `${edits} edits`}
                        />
                    ) : null}
                </>
            );
        }

        return (
            <>
                <Original {...props} />
                {tags}
            </>
        );
    });
});

interface MissingItemProps {
    change: IEntryChange;
    value: unknown;
    children: React.ReactNode;
}

/** A dashed row where a list item is on the other side only. */
const MissingItem = ({ change, value, children }: MissingItemProps) => {
    const fields = childFields(change.field, value, change.template);
    const summary = itemSummary(fields, value);
    return (
        <div
            data-testid={`cms.compare.${change.kind}-item`}
            className={
                "flex items-center gap-sm rounded-lg border-sm border-dashed border-neutral-muted px-md py-sm text-sm"
            }
        >
            <span
                className={cn(
                    "min-w-0 flex-1 truncate text-neutral-strong",
                    change.kind === "removed" && "line-through"
                )}
            >
                <span className={"font-semibold"}>{change.label}</span>
                {summary ? ` · ${summary}` : null}
            </span>
            {children}
        </div>
    );
};

/**
 * Rows after the items of a list. On the open revision, one for each item removed since the
 * baseline, with a button to restore it. On the baseline, one for each item added since.
 */
export const CompareRemovedItems = ListAfterItems.createDecorator(Original => {
    return createReactiveComponent(function CompareRemovedItems(props: ListAfterItemsProps) {
        const context = useCompareHighlight();
        const { presenter } = useFeature(CompareModeFeature);
        if (!context) {
            return <Original {...props} />;
        }

        if (context.side === "baseline") {
            const added = context.diff.addedTo(props.field.scopedName);
            return (
                <>
                    <Original {...props} />
                    {added.map(change => (
                        <MissingItem key={change.id} change={change} value={change.currentValue}>
                            <span className={"shrink-0 text-neutral-strong"}>
                                {`Not in ${context.baselineLabel || "the baseline"}`}
                            </span>
                        </MissingItem>
                    ))}
                </>
            );
        }

        const removed = context.diff.removedFrom(props.field.scopedName);
        return (
            <>
                <Original {...props} />
                {removed.map(change => (
                    <MissingItem key={change.id} change={change} value={change.baselineValue}>
                        <ChangeKindTag kind={"removed"} />
                        <span className={"shrink-0 text-neutral-strong"}>
                            {`Was item ${(change.item?.baselineIndex ?? 0) + 1}`}
                        </span>
                        {presenter.canRestore(change) ? (
                            <Button
                                variant={"secondary"}
                                size={"sm"}
                                icon={<RestoreIcon />}
                                text={"Restore"}
                                onClick={() => presenter.restore(change.id)}
                            />
                        ) : null}
                    </MissingItem>
                ))}
            </>
        );
    });
});
