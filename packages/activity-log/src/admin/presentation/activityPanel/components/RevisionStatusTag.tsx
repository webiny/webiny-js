import React from "react";
import { Tag } from "@webiny/admin-ui";

type StatusVariant = "success-light" | "neutral-muted" | "neutral-base-outline";

/**
 * Three weights for the CMS's three statuses. `published` is the only one that says something is
 * live, so it is the only filled colour; green rather than the accent, which the "Current" tag
 * beside it uses for a different question. `unpublished` is a takedown someone decided on, a
 * filled neutral; `draft` is "not yet", the quietest. A status the CMS adds later gets the draft
 * outline.
 */
const VARIANTS: Readonly<Record<string, StatusVariant>> = {
    published: "success-light",
    unpublished: "neutral-muted",
    draft: "neutral-base-outline"
};

interface RevisionStatusTagProps {
    status: string;
}

export const RevisionStatusTag = ({ status }: RevisionStatusTagProps) => {
    const variant = VARIANTS[status] ?? "neutral-base-outline";

    return <Tag className={"shrink-0"} variant={variant} content={status} />;
};
