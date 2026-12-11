import React from "react";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { ReactComponent as RestoreIcon } from "@webiny/icons/history.svg";
import { ListAfterItems, ListItemMeta } from "@webiny/app-admin/features/formModel/ListSlots.js";
import type {
    ListAfterItemsProps,
    ListItemMetaProps
} from "@webiny/app-admin/features/formModel/ListSlots.js";
import { CompareModeFeature } from "./feature.js";
import { useCompareHighlight } from "./CompareHighlightContext.js";
import { ChangeKindTag } from "./changes/ChangeKindTag.js";
import { childFields, itemSummary } from "./changes/valueText.js";

/** "Added", "Moved" or "2 edits" beside the title of a list item of the open revision. */
export const CompareListItemMeta = ListItemMeta.createDecorator(Original => {
    return createReactiveComponent(function CompareListItemMeta(props: ListItemMetaProps) {
        const context = useCompareHighlight();
        if (!context || context.side !== "current") {
            return <Original {...props} />;
        }
        const path = `${props.field.scopedName}.${props.index}`;
        const kind = context.diff.current.get(path);
        const edits = context.diff.changesInside(path).length;

        let tags: React.ReactNode = null;
        if (kind === "added" || (kind === "changed" && edits === 0)) {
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

/** A row for each item removed from a list of the open revision, with a button to restore it. */
export const CompareRemovedItems = ListAfterItems.createDecorator(Original => {
    return createReactiveComponent(function CompareRemovedItems(props: ListAfterItemsProps) {
        const context = useCompareHighlight();
        const { presenter } = useFeature(CompareModeFeature);
        if (!context || context.side !== "current") {
            return <Original {...props} />;
        }
        const removed = context.diff.removedFrom(props.field.scopedName);

        return (
            <>
                <Original {...props} />
                {removed.map(change => {
                    const fields = childFields(change.field, change.baselineValue, change.template);
                    const summary = itemSummary(fields, change.baselineValue);
                    const position = (change.item?.baselineIndex ?? 0) + 1;
                    return (
                        <div
                            key={change.id}
                            data-testid={"cms.compare.removed-item"}
                            className={
                                "flex items-center gap-sm rounded-lg border-sm border-dashed border-neutral-muted px-md py-sm text-sm"
                            }
                        >
                            <span
                                className={
                                    "min-w-0 flex-1 truncate text-neutral-strong line-through"
                                }
                            >
                                <span className={"font-semibold"}>{change.label}</span>
                                {summary ? ` · ${summary}` : null}
                            </span>
                            <ChangeKindTag kind={"removed"} />
                            <span className={"shrink-0 text-neutral-strong"}>
                                {`Was item ${position}`}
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
                        </div>
                    );
                })}
            </>
        );
    });
});
