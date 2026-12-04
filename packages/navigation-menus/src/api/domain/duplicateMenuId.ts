import { createHash } from "node:crypto";

/** A stable menu id for the copy of `oldMenuId` made in the new group, so a retry reuses it. */
export const duplicateMenuId = (oldMenuId: string, newGroupId: string): string =>
    createHash("sha256").update(`${oldMenuId}\n${newGroupId}`).digest("hex").slice(0, 24);
