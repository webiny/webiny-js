import type { TagProps } from "@webiny/admin-ui";
import type { MenuStatusKind } from "./MenuList/menuStatusState.js";

export interface StatusTag {
    text: string;
    variant: TagProps["variant"];
}

/** The outlined neutral tag of a sync state (designer answers 53, 73, 80); the editor and the drawer share it. */
export const SYNC_OUTLINE: TagProps["variant"] = "neutral-base-outline";

/** The menu status as a word in a `Tag` (7a); the list and the editor toolbar share it. */
export const STATUS_TAGS: Record<MenuStatusKind, StatusTag> = {
    draft: { text: "Draft", variant: "neutral-muted" },
    // The same neutral tag as Draft (designer answer 4).
    unpublished: { text: "Unpublished", variant: "neutral-muted" },
    published: { text: "Published", variant: "success-light" },
    changesPending: { text: "Changes pending", variant: "warning-light" },
    identifierInUse: { text: "Identifier in use", variant: "destructive-light" },
    duplicating: { text: "Duplicating…", variant: "neutral-muted" },
    // The list adds a "Retry" button beside it (designer answer 12); the variant is a designer question.
    duplicationIncomplete: { text: "Duplication incomplete", variant: "warning-light" }
};
