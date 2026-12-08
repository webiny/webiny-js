import React, { useState } from "react";
import type { DocumentElement } from "@webiny/website-builder-sdk";
import type { DocumentElementBindings } from "@webiny/website-builder-sdk";
import type { InputAstNode } from "@webiny/website-builder-sdk";
import { generateListItemId } from "@webiny/website-builder-sdk";
import { isListItemId } from "@webiny/website-builder-sdk";
import { LIST_ITEM_ID } from "@webiny/website-builder-sdk";
import { InputField } from "./InputField.js";
import { useInputValue } from "./useInputValue.js";
import { buildDefaultObject } from "./buildDefaultObject.js";
import { ObjectAddButton } from "~/inputRenderers/ObjectInput/index.js";
import { ObjectEmptyState } from "~/inputRenderers/ObjectInput/index.js";
import { ObjectFieldHeader } from "~/inputRenderers/ObjectInput/index.js";
import { ObjectFieldPanel } from "~/inputRenderers/ObjectInput/index.js";
import { ObjectRow } from "~/inputRenderers/ObjectInput/index.js";
import { ObjectRowActions } from "~/inputRenderers/ObjectInput/index.js";
import { useDrawerDepth } from "~/inputRenderers/ObjectInput/index.js";

interface ObjectListFieldProps {
    node: InputAstNode;
    element: DocumentElement;
    bindings: DocumentElementBindings["inputs"];
}

/**
 * A repeatable (list) object field. Rendered as a list of rows (one per item) plus an "Add"
 * button; clicking a row opens that item's drawer. Add / remove / reorder rewrite the whole array
 * and commit it through the container's `onChange`. Each item's fields are rendered as nested
 * `InputField`s with index-qualified paths (e.g. `items/0/label`).
 */
export function ObjectListField({ element, node, bindings }: ObjectListFieldProps) {
    const { value, onChange } = useInputValue(element.id, node);
    const items: any[] = Array.isArray(value) ? value : [];
    const [openIndex, setOpenIndex] = useState<number | null>(null);
    // The index whose panel is shown. Retained while closing so the content stays put during the
    // exit transition (openIndex goes null immediately, activeIndex lingers).
    const [activeIndex, setActiveIndex] = useState(0);
    const depth = useDrawerDepth();
    const label = node.input.label ?? node.name;

    const openItem = (index: number) => {
        setActiveIndex(index);
        setOpenIndex(index);
    };

    const commit = (next: any[]) => {
        onChange(({ value }) => {
            value.set(next);
        });
    };

    const handleAdd = () => {
        // A new item gets its own id (`_id`); moving or removing items keeps each item's id.
        commit([
            ...items,
            { ...buildDefaultObject(node.children), [LIST_ITEM_ID]: generateListItemId() }
        ]);
    };

    const handleRemove = (index: number) => {
        setOpenIndex(null);
        commit(items.filter((_, i) => i !== index));
    };

    const handleMoveUp = (index: number) => {
        if (index <= 0) {
            return;
        }
        const next = [...items];
        [next[index - 1], next[index]] = [next[index], next[index - 1]];
        commit(next);
    };

    const handleMoveDown = (index: number) => {
        if (index >= items.length - 1) {
            return;
        }
        const next = [...items];
        [next[index], next[index + 1]] = [next[index + 1], next[index]];
        commit(next);
    };

    return (
        <div className={"flex flex-col gap-sm"}>
            <ObjectFieldHeader label={label} description={node.input.description} />

            {items.length === 0 ? (
                <ObjectEmptyState onAdd={handleAdd} />
            ) : (
                <>
                    <div className={"flex flex-col gap-sm"}>
                        {items.map((item, index) => (
                            <ObjectRow
                                key={itemKey(node, item, index)}
                                title={deriveItemTitle(node, item, index)}
                                onOpen={() => openItem(index)}
                                actions={
                                    <ObjectRowActions
                                        onMoveUp={() => handleMoveUp(index)}
                                        onMoveDown={() => handleMoveDown(index)}
                                        onRemove={() => handleRemove(index)}
                                        canMoveUp={index > 0}
                                        canMoveDown={index < items.length - 1}
                                    />
                                }
                            />
                        ))}
                    </div>
                    <ObjectAddButton onClick={handleAdd} />
                </>
            )}

            <ObjectFieldPanel
                open={openIndex !== null}
                onClose={() => setOpenIndex(null)}
                title={deriveItemTitle(node, items[activeIndex], activeIndex)}
                depth={depth}
            >
                {node.children.map(child => {
                    const indexedChild = withIndexedPath(child, node.path, activeIndex);
                    return (
                        <InputField
                            key={indexedChild.path}
                            element={element}
                            node={indexedChild}
                            bindings={bindings}
                        />
                    );
                })}
            </ObjectFieldPanel>
        </div>
    );
}

/**
 * A row's React key: the item's id, so a row (and its open drawer) follows the item when items move;
 * the index for an item saved before items had ids.
 */
function itemKey(node: InputAstNode, item: any, index: number): string {
    const id = item?.[LIST_ITEM_ID];
    return isListItemId(id) ? `${node.path}#${id}` : `${node.path}/${index}`;
}

/**
 * Derives a human-readable title for a list item: the first non-empty text value found among its
 * fields, falling back to "<label> #<n>".
 */
function deriveItemTitle(node: InputAstNode, item: any, index: number): string {
    const label = node.input.label ?? node.name;

    if (item && typeof item === "object") {
        for (const child of node.children) {
            const childValue = item[child.name];
            if (
                !child.input.hideFromUi &&
                (child.type === "text" || child.type === "longText") &&
                typeof childValue === "string" &&
                childValue.trim()
            ) {
                return childValue;
            }
        }
    }

    return `${label} #${index + 1}`;
}

/**
 * Rewrites an AST node (and its descendants) so that paths under a list container include the
 * given item index, e.g. `items/label` -> `items/0/label`.
 */
function withIndexedPath(node: InputAstNode, listPath: string, index: number): InputAstNode {
    const prefix = `${listPath}/`;
    const indexedPrefix = `${listPath}/${index}/`;

    const rewrite = (current: InputAstNode): InputAstNode => ({
        ...current,
        path: current.path.startsWith(prefix)
            ? indexedPrefix + current.path.slice(prefix.length)
            : current.path,
        children: current.children.map(rewrite)
    });

    return rewrite(node);
}
