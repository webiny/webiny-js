import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { cn } from "@webiny/admin-ui";
import { Link } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { WithDefaultNodeData } from "@webiny/admin-ui";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { EditorTreeRowData } from "~/admin/domain/menuTree/EditorTreeRows.js";
import type { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/abstractions.js";
import { PREVIEW_TAG } from "~/admin/presentation/MenuEditor/RowFlags.js";
import { HandMadeRow } from "./HandMadeRow.js";

const MUTED = "text-neutral-strong";
const REFRESH_TEXT = "Refresh";

export interface NodeTreeRowProps {
    presenter: MenuEditorPresenter.Interface;
    row: WithDefaultNodeData<EditorTreeRowData>;
    /** The hand-made node of a `kind: "node"` row; null for preview, info and show-all rows. */
    node: EditorNode | null;
}

/** One tree row: a hand-made node, a list node's preview info row, a preview row or "Show all (n)". */
export const NodeTreeRow = createReactiveComponent(({ presenter, row, node }: NodeTreeRowProps) => {
    if (row.kind === "previewInfo") {
        return (
            <>
                <Text size={"sm"} className={MUTED}>
                    {row.label}
                </Text>
                <Button
                    variant={"ghost"}
                    size={"sm"}
                    text={REFRESH_TEXT}
                    onClick={event => {
                        // The row's own click must not reach the tree.
                        event.stopPropagation();
                        presenter.refreshPreview(row.nodeId);
                    }}
                />
            </>
        );
    }
    if (row.kind === "showAll") {
        return (
            <Link
                to={""}
                onClick={event => {
                    event.preventDefault();
                    event.stopPropagation();
                    presenter.generated.showAll(row.nodeId);
                }}
            >
                {row.label}
            </Link>
        );
    }
    if (row.kind === "generated") {
        return (
            <>
                <Text className={cn(MUTED, "min-w-0 truncate")}>{row.label}</Text>
                <span className={"shrink-0"}>
                    <Tag content={PREVIEW_TAG.text} variant={PREVIEW_TAG.variant} />
                </span>
                {row.url ? (
                    <Text size={"sm"} className={cn(MUTED, "min-w-0 truncate")}>
                        {row.url}
                    </Text>
                ) : null}
            </>
        );
    }
    if (!node) {
        return null;
    }
    return <HandMadeRow presenter={presenter} node={node} />;
});
