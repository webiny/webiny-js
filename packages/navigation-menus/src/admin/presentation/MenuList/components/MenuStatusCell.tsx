import React from "react";
import { Tag } from "@webiny/admin-ui";
import type { TagProps } from "@webiny/admin-ui";
import type { MenuListRow } from "../abstractions.js";
import type { MenuStatusKind } from "../menuStatusState.js";

interface MenuStatusTag {
    text: string;
    variant: TagProps["variant"];
}

const STATUS_TAGS: Record<MenuStatusKind, MenuStatusTag> = {
    draft: { text: "Draft", variant: "neutral-muted" },
    // The same neutral tag as Draft (designer answer 4).
    unpublished: { text: "Unpublished", variant: "neutral-muted" },
    published: { text: "Published", variant: "success-light" },
    changesPending: { text: "Changes pending", variant: "warning-light" },
    identifierInUse: { text: "Identifier in use", variant: "destructive-light" },
    duplicating: { text: "Duplicating…", variant: "neutral-muted" },
    // Its "Retry" button lands in 7e (designer answer 12); the variant is a designer question.
    duplicationIncomplete: { text: "Duplication incomplete", variant: "warning-light" }
};

export interface MenuStatusCellProps {
    row: MenuListRow;
}

/** The status as a word; none on a root kept only as context (designer answer 5). */
export const MenuStatusCell = ({ row }: MenuStatusCellProps) => {
    if (row.context) {
        return null;
    }
    const tag = STATUS_TAGS[row.status];
    return <Tag variant={tag.variant} content={tag.text} />;
};
