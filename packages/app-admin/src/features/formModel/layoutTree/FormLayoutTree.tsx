import React, { useState } from "react";
import { observer } from "mobx-react-lite";
import { cn, Icon, Text } from "@webiny/admin-ui";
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
import type { IFormVM } from "../abstractions.js";
import { buildLayoutTree, type ILayoutTreeNode } from "./buildLayoutTree.js";
import { filterLayoutTree } from "./filterLayoutTree.js";

/** While searching, every container that holds a match is shown open. */
const NOTHING_COLLAPSED: ReadonlySet<string> = new Set();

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

const nodeIcon = (node: ILayoutTreeNode): React.ReactElement => {
    switch (node.kind) {
        case "tab":
            return <TabIcon />;
        case "item":
            return <ObjectIcon />;
        case "list":
            return node.isTemplated ? <DynamicZoneIcon /> : <ListIcon />;
        case "object":
            return node.isTemplated ? <DynamicZoneIcon /> : <ObjectIcon />;
        default:
            return (node.fieldType && FIELD_TYPE_ICONS[node.fieldType]) || <DefaultIcon />;
    }
};

interface FormLayoutTreeProps {
    form: IFormVM;
    /** Shows only the nodes whose label contains this text, with the containers above them. */
    query?: string;
    className?: string;
}

/**
 * The fields of a form as a tree, nested the way the form nests them. Clicking a node scrolls the
 * form to that field, opening any tab and collapsed container on the way. Fields that fail
 * validation show their message under the label, and every container above them is marked.
 */
export const FormLayoutTree = observer(({ form, query = "", className }: FormLayoutTreeProps) => {
    const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
    const [selectedId, setSelectedId] = useState<string | null>(null);

    const searching = query.trim() !== "";
    const nodes = filterLayoutTree(buildLayoutTree(form), query);

    const toggle = (id: string) => {
        setCollapsed(current => {
            const next = new Set(current);
            if (next.has(id)) {
                next.delete(id);
            } else {
                next.add(id);
            }
            return next;
        });
    };

    const select = (node: ILayoutTreeNode) => {
        setSelectedId(node.id);
        node.activateTab?.();
        if (node.focusPath) {
            form.focusField(node.focusPath);
        }
    };

    if (searching && nodes.length === 0) {
        return (
            <Text
                as={"div"}
                size={"sm"}
                className={cn("px-sm py-xs text-neutral-strong", className)}
            >
                No fields match &quot;{query.trim()}&quot;.
            </Text>
        );
    }

    return (
        <ul role={"tree"} className={cn("flex flex-col", className)}>
            {nodes.map(node => (
                <TreeNode
                    key={node.id}
                    node={node}
                    depth={0}
                    query={query}
                    collapsed={searching ? NOTHING_COLLAPSED : collapsed}
                    selectedId={selectedId}
                    onToggle={toggle}
                    onSelect={select}
                />
            ))}
        </ul>
    );
});

interface TreeNodeProps {
    node: ILayoutTreeNode;
    depth: number;
    query: string;
    collapsed: ReadonlySet<string>;
    selectedId: string | null;
    onToggle: (id: string) => void;
    onSelect: (node: ILayoutTreeNode) => void;
}

const TreeNode = ({
    node,
    depth,
    query,
    collapsed,
    selectedId,
    onToggle,
    onSelect
}: TreeNodeProps) => {
    const hasChildren = node.children.length > 0;
    const open = hasChildren && !collapsed.has(node.id);
    const selected = selectedId === node.id;
    // While searching every container is open, so collapsing would do nothing.
    const canToggle = hasChildren && query.trim() === "";

    return (
        <li
            role={"treeitem"}
            aria-expanded={hasChildren ? open : undefined}
            aria-selected={selected}
            aria-invalid={node.hasErrors || undefined}
        >
            <div
                className={cn(
                    "group flex items-start gap-sm rounded-sm py-[6px] pr-sm cursor-pointer",
                    "hover:bg-neutral-dimmed",
                    selected && "bg-neutral-dimmed"
                )}
                style={{ paddingInlineStart: 4 + depth * 16 }}
                onClick={() => onSelect(node)}
            >
                {/* Icons sit in boxes one text line tall, so they line up with the label, not its error. */}
                <span className={"flex h-[20px] w-md shrink-0 items-center justify-center"}>
                    {canToggle ? (
                        <button
                            type={"button"}
                            aria-label={open ? `Collapse ${node.label}` : `Expand ${node.label}`}
                            className={"flex"}
                            onClick={event => {
                                event.stopPropagation();
                                onToggle(node.id);
                            }}
                        >
                            <Icon
                                icon={<ChevronIcon />}
                                label={""}
                                size={"sm"}
                                color={"neutral-light"}
                                className={cn("transition-transform", open && "rotate-90")}
                            />
                        </button>
                    ) : null}
                </span>
                <span className={"flex h-[20px] shrink-0 items-center"}>
                    <Icon
                        icon={nodeIcon(node)}
                        label={node.kind}
                        size={"sm"}
                        color={"neutral-light"}
                        className={cn(node.hasErrors && "fill-destructive")}
                    />
                </span>
                <div className={"flex min-w-0 flex-col"}>
                    <Text
                        size={"md"}
                        className={cn(
                            "truncate",
                            node.hasErrors ? "text-destructive-primary" : "text-neutral-primary"
                        )}
                    >
                        <HighlightedLabel label={node.label} query={query} />
                    </Text>
                    {node.error ? (
                        <Text size={"sm"} className={"text-destructive-primary"}>
                            {node.error}
                        </Text>
                    ) : null}
                </div>
            </div>
            {open ? (
                <ul role={"group"}>
                    {node.children.map(child => (
                        <TreeNode
                            key={child.id}
                            node={child}
                            depth={depth + 1}
                            query={query}
                            collapsed={collapsed}
                            selectedId={selectedId}
                            onToggle={onToggle}
                            onSelect={onSelect}
                        />
                    ))}
                </ul>
            ) : null}
        </li>
    );
};

/** The label with the first occurrence of the search text in bold. */
const HighlightedLabel = ({ label, query }: { label: string; query: string }) => {
    const needle = query.trim().toLowerCase();
    const start = needle ? label.toLowerCase().indexOf(needle) : -1;

    if (start === -1) {
        return <>{label}</>;
    }

    const end = start + needle.length;
    return (
        <>
            {label.slice(0, start)}
            <strong className={"font-semibold"}>{label.slice(start, end)}</strong>
            {label.slice(end)}
        </>
    );
};
