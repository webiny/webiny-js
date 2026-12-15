import React from "react";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { cn } from "@webiny/admin-ui";
import get from "lodash/get.js";
import { ReactComponent as RestoreIcon } from "@webiny/icons/history.svg";
import {
    ListAfterItems,
    ListItemFrame,
    ListItemMeta
} from "@webiny/app-admin/features/formModel/ListSlots.js";
import type {
    ListAfterItemsProps,
    ListItemFrameProps,
    ListItemMetaProps
} from "@webiny/app-admin/features/formModel/ListSlots.js";
import type { IEntryChange } from "~/domain/contentEntry/diff/index.js";
import { CompareModeFeature } from "./feature.js";
import { useCompareHighlight } from "./CompareHighlightContext.js";
import { anchorKey } from "./align/alignment.js";
import { ChangeKindTag } from "./changes/ChangeKindTag.js";
import type { ICompareHighlightContext } from "./CompareHighlightContext.js";
import { Anchor } from "./align/Anchor.js";
import { ViewedToggle } from "./ViewedToggle.js";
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

        const change =
            context.side === "current" && (kind === "added" || kind === "moved")
                ? context.diff.changes.find(item => item.kind === kind && item.currentPath === path)
                : undefined;

        return (
            <>
                <Original {...props} />
                {tags}
                {change ? (
                    // The title opens and closes the item; ticking "Viewed" should not.
                    <span onClick={event => event.stopPropagation()}>
                        <ViewedToggle change={change} compact={true} />
                    </span>
                ) : null}
            </>
        );
    });
});

const OTHER_SIDE = { baseline: "current", current: "baseline" } as const;

/** An item of the other side that this side does not have, and where it goes on this side. */
interface IMissingItem {
    change: IEntryChange;
    /** The anchor key of the item on the other side. */
    anchor: string;
    /** The index of the item on this side it goes before, or `null` for after the last one. */
    before: number | null;
}

/**
 * The items of the other side that the list at `listPath` does not have on this side: removed
 * items on the open revision, added items on the baseline. Each goes before the first item that
 * follows it on the other side and is on this side too.
 */
const missingItems = (context: ICompareHighlightContext, listPath: string): IMissingItem[] => {
    const { diff, side } = context;
    const other = OTHER_SIDE[side];
    const changes = side === "current" ? diff.removedFrom(listPath) : diff.addedTo(listPath);
    const ids = (list: unknown) => {
        return (Array.isArray(list) ? list : []).map(
            item => (item as { _id?: string } | null)?._id
        );
    };
    const here = ids(get(context.values(side), listPath));

    return changes.flatMap(change => {
        const item = change.item;
        const otherIndex = side === "current" ? item?.baselineIndex : item?.currentIndex;
        if (!item || otherIndex === null || otherIndex === undefined) {
            return [];
        }
        const otherPath = item.listPath[other];
        const there = ids(get(context.values(other), otherPath));
        let before: number | null = null;
        for (let index = otherIndex + 1; index < there.length; index++) {
            const at = there[index] ? here.indexOf(there[index]) : -1;
            if (at !== -1) {
                before = at;
                break;
            }
        }
        const anchor = anchorKey(context.values(other), `${otherPath}.${otherIndex}`);
        return [{ change, anchor, before }];
    });
};

const HATCH: React.CSSProperties = {
    backgroundImage:
        "repeating-linear-gradient(135deg, var(--border-color-neutral-dimmed) 0 1px, transparent 1px 8px)"
};

/**
 * Stripes where an item is on the other side only, as tall as that item, with what it was. On the
 * open revision, a removed item can be restored from here.
 */
const MissingItem = createReactiveComponent(
    ({ context, missing }: { context: ICompareHighlightContext; missing: IMissingItem }) => {
        const { presenter } = useFeature(CompareModeFeature);
        const { change } = missing;
        const value = change.kind === "removed" ? change.baselineValue : change.currentValue;
        const summary = itemSummary(childFields(change.field, value, change.template), value);
        const current = context.side === "current";
        return (
            <Anchor anchor={missing.anchor} fill={true} data-compare-change-ids={change.id}>
                <div
                    style={HATCH}
                    data-testid={`cms.compare.${change.kind}-item`}
                    className={"flex items-start rounded-lg border-sm border-neutral-dimmed p-sm"}
                >
                    <div
                        className={
                            "flex min-w-0 flex-1 items-center gap-sm rounded-md bg-neutral-base px-sm py-xs text-sm"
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
                        {current ? (
                            <>
                                <ChangeKindTag kind={"removed"} />
                                <ViewedToggle change={change} />
                                {presenter.canRestore(change) ? (
                                    <Button
                                        variant={"secondary"}
                                        size={"sm"}
                                        icon={<RestoreIcon />}
                                        text={"Restore"}
                                        onClick={() => presenter.restore(change.id)}
                                    />
                                ) : null}
                            </>
                        ) : (
                            <span className={"shrink-0 text-neutral-strong"}>
                                {`Not in ${context.baselineLabel || "the baseline"}`}
                            </span>
                        )}
                    </div>
                </div>
            </Anchor>
        );
    }
);

/** The ids of the changes to a whole list item on this side: added, removed or moved. */
const itemChangeIds = (context: ICompareHighlightContext, path: string): string | undefined => {
    const ids = context.diff.changes
        .filter(change => {
            const at = context.side === "baseline" ? change.baselinePath : change.currentPath;
            return at === path && change.item !== null;
        })
        .map(change => change.id);
    return ids.length > 0 ? ids.join(" ") : undefined;
};

/**
 * Each list item is an anchor the two sides line up at. Before it come the items of the other
 * side that this side does not have, as stripes the height of the item.
 */
export const CompareListItemFrame = ListItemFrame.createDecorator(Original => {
    return createReactiveComponent(function CompareListItemFrame(props: ListItemFrameProps) {
        const context = useCompareHighlight();
        if (!context) {
            return <Original {...props} />;
        }
        const listPath = props.field.scopedName;
        const path = `${listPath}.${props.index}`;
        const before = missingItems(context, listPath).filter(item => item.before === props.index);
        return (
            <>
                {before.map(missing => (
                    <MissingItem key={missing.change.id} context={context} missing={missing} />
                ))}
                <Anchor
                    anchor={context.anchorKey(path)}
                    data-compare-change-ids={itemChangeIds(context, path)}
                >
                    <Original {...props} />
                </Anchor>
            </>
        );
    });
});

/**
 * After the items of a list: the other side's items that come after this side's last one, and an
 * anchor for the end of the list, so what follows the list lines up too.
 */
export const CompareRemovedItems = ListAfterItems.createDecorator(Original => {
    return createReactiveComponent(function CompareRemovedItems(props: ListAfterItemsProps) {
        const context = useCompareHighlight();
        if (!context) {
            return <Original {...props} />;
        }
        const listPath = props.field.scopedName;
        const after = missingItems(context, listPath).filter(item => item.before === null);
        return (
            <>
                <Original {...props} />
                {after.length > 0 ? (
                    <div className={"flex flex-col gap-md"}>
                        {after.map(missing => (
                            <MissingItem
                                key={missing.change.id}
                                context={context}
                                missing={missing}
                            />
                        ))}
                    </div>
                ) : null}
                <Anchor anchor={`${context.anchorKey(listPath)}:end`} />
            </>
        );
    });
});
