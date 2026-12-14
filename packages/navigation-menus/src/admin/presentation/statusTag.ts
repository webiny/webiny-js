import type { TagProps } from "@webiny/admin-ui";
import type { MenuStatusKind } from "./MenuList/menuStatusState.js";

export interface StatusTag {
    text: string;
    variant: TagProps["variant"];
}

/**
 * The lighter neutral tag: "Generated" / "Preview", "Uses defaults", "Not set",
 * "From <level>", "Moved by sync" and "Original has changes".
 */
export const STATUS_LIGHT: NonNullable<TagProps["variant"]> = "neutral-light";

export const STATUS_STRONG: NonNullable<TagProps["variant"]> = "neutral-muted";

export const CURRENT_REVISION_VARIANT: NonNullable<TagProps["variant"]> = "neutral-base-outline";

export const STATUS_TAGS: Record<MenuStatusKind, StatusTag> = {
    draft: { text: "Draft", variant: "neutral-muted" },
    unpublished: { text: "Unpublished", variant: "neutral-muted" },
    published: { text: "Published", variant: "success-light" },
    changesPending: { text: "Changes pending", variant: "warning-light" },
    identifierInUse: { text: "Identifier in use", variant: "destructive-light" },
    duplicating: { text: "Duplicating…", variant: "neutral-muted" },
    duplicationIncomplete: { text: "Duplication incomplete", variant: "warning-light" }
};
