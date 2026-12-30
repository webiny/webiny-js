import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Text } from "@webiny/admin-ui";
import get from "lodash/get.js";
import { ListAfterItems } from "@webiny/app-admin/features/formModel/ListSlots.js";
import { ListItemFrame } from "@webiny/app-admin/features/formModel/ListSlots.js";
import { ListItemMeta } from "@webiny/app-admin/features/formModel/ListSlots.js";
import { useListItemColorMark } from "@webiny/app-admin/features/formModel/ListSlots.js";
import type { ListAfterItemsProps } from "@webiny/app-admin/features/formModel/ListSlots.js";
import type { ListItemColorMarkParams } from "@webiny/app-admin/features/formModel/ListSlots.js";
import type { ListItemFrameProps } from "@webiny/app-admin/features/formModel/ListSlots.js";
import type { ListItemMetaProps } from "@webiny/app-admin/features/formModel/ListSlots.js";
import type { EntryDiffKind } from "~/domain/contentEntry/diff/index.js";
import type { EntryDiffSide } from "~/domain/contentEntry/diff/index.js";
import type { IEntryChange } from "~/domain/contentEntry/diff/index.js";
import { useCompareHighlight } from "./CompareHighlightContext.js";
import { useMarkOwner } from "./MarkOwner.js";
import { anchorKey } from "./align/alignment.js";
import { ChangeKindTag } from "./changes/ChangeKindTag.js";
import type { ICompareHighlightContext } from "./CompareHighlightContext.js";
import { Anchor } from "./align/Anchor.js";

/**
 * Tags beside the title of a list item: "Added", "Moved" or "2 edits" on the open revision, and
 * "Removed", "Moved" or "2 edits" on the baseline. Items added, removed or moved in a list inside
 * the item count too, as "changes".
 */
export const CompareListItemMeta = ListItemMeta.createDecorator(Original => {
    return createReactiveComponent(function CompareListItemMeta(props: ListItemMetaProps) {
        const context = useCompareHighlight();
        if (!context) {
            return <Original {...props} />;
        }
        const path = `${props.field.scopedName}.${props.index}`;
        const kind = context.diff[context.side].get(path);
        const inside = context.diff.allChangesInside(context.side, path);
        const edits = inside.length;
        /*
         * "2 edits" when only fields changed, "4 changes" when items inside were added, removed
         * or moved too.
         */
        const noun = inside.every(change => change.kind === "changed") ? "edit" : "change";

        let tags: React.ReactNode = null;
        if (kind === "added" || kind === "removed") {
            tags = <ChangeKindTag kind={kind} />;
        } else if (kind === "changed" && edits === 0) {
            // A list item changes as a whole only when a dynamic zone item gets another template.
            tags = <ChangeKindTag kind={"changed"} text={"Template changed"} />;
        } else if (kind === "moved" || edits > 0) {
            tags = (
                <>
                    {kind === "moved" ? <ChangeKindTag kind={"moved"} /> : null}
                    {edits > 0 ? (
                        <ChangeKindTag
                            kind={"changed"}
                            text={edits === 1 ? `1 ${noun}` : `${edits} ${noun}s`}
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

/** The colour of the bar at the start of a changed list item's header, as on a changed field. */
const MARK_COLORS: Record<EntryDiffKind, string> = {
    changed: "var(--color-warning)",
    added: "var(--color-success)",
    removed: "var(--color-destructive)",
    moved: "var(--color-neutral-strong)"
};

/**
 * A changed list item gets a bar at the start of its header in the colour of the change: added,
 * removed or moved, or edited when a field inside it changed.
 */
export const CompareListItemColorMark = useListItemColorMark.createDecorator(original => {
    return function useCompareListItemColorMark(params: ListItemColorMarkParams) {
        const colorMark = original(params);
        const context = useCompareHighlight();
        if (!context || !params.field) {
            return colorMark;
        }
        const path = `${params.field.scopedName}.${params.index}`;
        const kind = context.diff[context.side].get(path);
        if (kind) {
            return MARK_COLORS[kind];
        }
        const inside = context.diff.allChangesInside(context.side, path);
        return inside.length > 0 ? MARK_COLORS.changed : colorMark;
    };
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
 * The places in the list at `listPath` where the other side has an item and this side does not:
 * removed items on the open revision, added items on the baseline, and on both sides the other
 * place of an item that moved. Each goes before the first item that follows it on the other side
 * and is on this side too.
 */
const missingItems = (context: ICompareHighlightContext, listPath: string): IMissingItem[] => {
    const { diff, side } = context;
    const other = OTHER_SIDE[side];
    const changes = [
        ...(side === "current" ? diff.removedFrom(listPath) : diff.addedTo(listPath)),
        ...diff.movedIn(side, listPath)
    ];
    const ids = (list: unknown) => {
        return (Array.isArray(list) ? list : []).map(
            item => (item as { _id?: string } | null)?._id
        );
    };
    const here = ids(get(context.values(side), listPath));

    const otherIndexOf = (change: IEntryChange) => {
        return (side === "current" ? change.item?.baselineIndex : change.item?.currentIndex) ?? -1;
    };
    // In the other side's order, so placeholders that go to the same place stay in that order.
    changes.sort((a, b) => otherIndexOf(a) - otherIndexOf(b));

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
        let anchor = anchorKey(context.values(other), `${otherPath}.${otherIndex}`);
        if (change.kind === "moved") {
            // The moved item's anchor on the other side has that side in its key.
            anchor = `${anchor}@${other}`;
        }
        return [{ change, anchor, before }];
    });
};

/** Soft light grey bands on white, as in the design. */
const HATCH: React.CSSProperties = {
    backgroundImage:
        "repeating-linear-gradient(135deg, var(--color-neutral-light) 0 6px, transparent 6px 14px)"
};

/** What a placeholder says, by the kind of change and the side it is on. */
const placeholderLabel = (
    change: IEntryChange,
    side: EntryDiffSide,
    revision: string,
    baseline: string
) => {
    if (change.kind === "moved") {
        return side === "current" ? `Moved away in ${revision}` : `Moved here in ${revision}`;
    }
    return change.kind === "removed" ? `Removed in ${revision}` : `Not in ${baseline}`;
};

/**
 * Stripes where the other side has an item and this side does not, as tall as that item: "Removed
 * in v2" on the open revision, "Not in v1" on the baseline, and for a moved item "Moved away in
 * v2" at its old place and "Moved here in v2" at its new one.
 */
const MissingItem = ({
    context,
    missing
}: {
    context: ICompareHighlightContext;
    missing: IMissingItem;
}) => {
    const { change } = missing;
    const label = placeholderLabel(
        change,
        context.side,
        context.currentLabel || "this revision",
        context.baselineLabel || "the baseline"
    );
    return (
        <Anchor anchor={missing.anchor} fill={true}>
            <div
                style={HATCH}
                data-testid={`cms.compare.${change.kind}-item`}
                className={"rounded-lg border-sm border-neutral-dimmed bg-neutral-base px-md"}
            >
                {/* As tall as an item's header, so the label is level with the item's title. */}
                <div className={"flex h-[60px] items-center"}>
                    <Text size={"sm"} className={"font-semibold text-neutral-strong"}>
                        {label}
                    </Text>
                </div>
            </div>
        </Anchor>
    );
};

/**
 * Each list item is an anchor the two sides line up at. Before it come the items of the other
 * side that this side does not have, as stripes the height of the item.
 */
export const CompareListItemFrame = ListItemFrame.createDecorator(Original => {
    return createReactiveComponent(function CompareListItemFrame(props: ListItemFrameProps) {
        const context = useCompareHighlight();
        useMarkOwner(!!context);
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
                <Anchor anchor={context.anchorKey(path)}>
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
        useMarkOwner(!!context);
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
