import { createHash } from "crypto";
import stringify from "fast-json-stable-stringify";
import type { NavigationMenuNode } from "@webiny/api-core/features/navigationMenus/index.js";

export const nodeTextHash = (node: NavigationMenuNode, translatableFieldIds: string[]): string => {
    const fields: Record<string, unknown> = {};
    for (const fieldId of translatableFieldIds) {
        if (fieldId in node.extensions) {
            fields[fieldId] = node.extensions[fieldId];
        }
    }
    const text = stringify({ title: node.title ?? "", fields });
    return createHash("sha256").update(text).digest("hex").slice(0, 32);
};
