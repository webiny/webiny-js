import React from "react";
import { cn } from "@webiny/admin-ui";
import { Icon } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { ReactComponent as ChevronIcon } from "@webiny/icons/keyboard_arrow_right.svg";
import { ReactComponent as TextIcon } from "@webiny/icons/title.svg";
import { ReactComponent as LongTextIcon } from "@webiny/icons/notes.svg";
import { ReactComponent as NumberIcon } from "@webiny/icons/numbers.svg";
import { ReactComponent as BooleanIcon } from "@webiny/icons/toggle_on.svg";
import { ReactComponent as DateIcon } from "@webiny/icons/calendar_today.svg";
import { ReactComponent as FileIcon } from "@webiny/icons/image.svg";
import { ReactComponent as RefIcon } from "@webiny/icons/link.svg";
import { ReactComponent as ObjectIcon } from "@webiny/icons/data_object.svg";
import { ReactComponent as DynamicZoneIcon } from "@webiny/icons/account_tree.svg";
import { ReactComponent as ListIcon } from "@webiny/icons/format_list_bulleted.svg";
import { ReactComponent as TabIcon } from "@webiny/icons/tab.svg";
import { ReactComponent as DefaultIcon } from "@webiny/icons/segment.svg";
import { LayoutTreePresenter } from "./abstractions.js";

const FIELD_TYPE_ICONS: Record<string, React.ReactElement> = {
    text: <TextIcon />,
    "long-text": <LongTextIcon />,
    lexical: <LongTextIcon />,
    "rich-text": <LongTextIcon />,
    number: <NumberIcon />,
    boolean: <BooleanIcon />,
    datetime: <DateIcon />,
    file: <FileIcon />,
    fileUrl: <FileIcon />,
    ref: <RefIcon />
};

const nodeIcon = (item: LayoutTreePresenter.ItemViewModel): React.ReactElement => {
    switch (item.kind) {
        case "tab":
            return <TabIcon />;
        case "item":
            return <ObjectIcon />;
        case "list":
            return item.isTemplated ? <DynamicZoneIcon /> : <ListIcon />;
        case "object":
            return item.isTemplated ? <DynamicZoneIcon /> : <ObjectIcon />;
        default:
            return (item.fieldType && FIELD_TYPE_ICONS[item.fieldType]) || <DefaultIcon />;
    }
};

const CHANGE_LABELS: Record<LayoutTreePresenter.ChangeKind, string> = {
    changed: "Changed",
    added: "Added",
    removed: "An item was removed",
    moved: "Moved"
};

const MARKER = "ml-auto flex h-[20px] shrink-0 items-center pl-xs";

/**
 * The change mark at the end of a row. A field that changed has a dot, an added item a "+", a list
 * that lost an item a "-". A container shows how many changes are inside it, so a collapsed one
 * still says how much changed under it. A list that lost an item and has other changes shows both.
 */
const ChangeMarker = ({ item }: { item: LayoutTreePresenter.ItemViewModel }) => {
    if (!item.hasChanges) {
        return null;
    }
    if (item.change === "added" || item.change === "removed") {
        const added = item.change === "added";
        const insideLabel =
            item.changeCount === 1 ? "1 change inside" : `${item.changeCount} changes inside`;
        return (
            <span className={cn(MARKER, "gap-xs")}>
                {item.changeCount > 0 ? (
                    <span
                        aria-label={insideLabel}
                        title={insideLabel}
                        data-change={"inside"}
                        className={"text-xs text-neutral-strong"}
                    >
                        {item.changeCount}
                    </span>
                ) : null}
                <span
                    role={"img"}
                    aria-label={CHANGE_LABELS[item.change]}
                    title={CHANGE_LABELS[item.change]}
                    data-change={item.change}
                    className={cn(
                        "flex size-[16px] items-center justify-center rounded-sm text-xs leading-none text-neutral-primary",
                        added ? "bg-success-subtle" : "bg-destructive-subtle"
                    )}
                >
                    {added ? "+" : "\u2212"}
                </span>
            </span>
        );
    }
    if (!item.change && item.changeCount > 0) {
        const label =
            item.changeCount === 1 ? "1 change inside" : `${item.changeCount} changes inside`;
        return (
            <span className={MARKER}>
                <span
                    aria-label={label}
                    title={label}
                    data-change={"inside"}
                    className={"text-xs text-neutral-strong"}
                >
                    {item.changeCount}
                </span>
            </span>
        );
    }
    const label = item.change ? CHANGE_LABELS[item.change] : "Changed inside";
    return (
        <span className={MARKER}>
            <span
                role={"img"}
                aria-label={label}
                title={label}
                data-change={item.change ?? "inside"}
                className={cn(
                    "block size-[8px] rounded-full",
                    item.change ? "bg-warning" : "bg-warning-muted"
                )}
            />
        </span>
    );
};

interface LayoutTreeNodeProps {
    item: LayoutTreePresenter.ItemViewModel;
    depth: number;
    onToggle: (id: string) => void;
    onSelect: (id: string) => void;
}

/** One row of `FormLayoutTree`, and the rows under it while it is open. */
export const LayoutTreeNode = ({ item, depth, onToggle, onSelect }: LayoutTreeNodeProps) => {
    return (
        <li
            role={"treeitem"}
            aria-expanded={item.hasChildren ? item.open : undefined}
            aria-selected={item.selected}
            aria-invalid={item.hasErrors || undefined}
        >
            <div
                className={cn(
                    "group flex items-start gap-sm rounded-sm py-[6px] pr-sm cursor-pointer",
                    "hover:bg-neutral-dimmed",
                    item.selected && "bg-neutral-dimmed"
                )}
                style={{ paddingInlineStart: 4 + depth * 16 }}
                onClick={() => onSelect(item.id)}
            >
                {/* Icons sit in boxes one text line tall, so they line up with the label, not its error. */}
                <span className={"flex h-[20px] w-md shrink-0 items-center justify-center"}>
                    {item.canToggle ? (
                        <button
                            type={"button"}
                            aria-label={
                                item.open ? `Collapse ${item.label}` : `Expand ${item.label}`
                            }
                            className={"flex"}
                            onClick={event => {
                                event.stopPropagation();
                                onToggle(item.id);
                            }}
                        >
                            <Icon
                                icon={<ChevronIcon />}
                                label={""}
                                size={"sm"}
                                color={"neutral-light"}
                                className={cn("transition-transform", item.open && "rotate-90")}
                            />
                        </button>
                    ) : null}
                </span>
                <span className={"flex h-[20px] shrink-0 items-center"}>
                    <Icon
                        icon={nodeIcon(item)}
                        label={item.kind}
                        size={"sm"}
                        color={"neutral-light"}
                        className={cn(item.hasErrors && "fill-destructive")}
                    />
                </span>
                <div className={"flex min-w-0 flex-col"}>
                    <Text
                        size={"md"}
                        className={cn(
                            "truncate",
                            item.hasErrors ? "text-destructive-primary" : "text-neutral-primary"
                        )}
                    >
                        <HighlightedLabel item={item} />
                    </Text>
                    {item.error ? (
                        <Text size={"sm"} className={"text-destructive-primary"}>
                            {item.error}
                        </Text>
                    ) : null}
                </div>
                <ChangeMarker item={item} />
            </div>
            {item.open ? (
                <ul role={"group"}>
                    {item.children.map(child => (
                        <LayoutTreeNode
                            key={child.id}
                            item={child}
                            depth={depth + 1}
                            onToggle={onToggle}
                            onSelect={onSelect}
                        />
                    ))}
                </ul>
            ) : null}
        </li>
    );
};

/** The label with the search match in bold. */
const HighlightedLabel = ({ item }: { item: LayoutTreePresenter.ItemViewModel }) => {
    if (!item.match) {
        return <>{item.label}</>;
    }

    const { start, end } = item.match;
    return (
        <>
            {item.label.slice(0, start)}
            <strong className={"font-semibold"}>{item.label.slice(start, end)}</strong>
            {item.label.slice(end)}
        </>
    );
};
