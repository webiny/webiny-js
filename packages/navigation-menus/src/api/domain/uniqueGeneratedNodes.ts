import type { NavigationGeneratedNode } from "@webiny/api-core/features/navigationMenus/index.js";

/** Node ids must be unique: an empty or repeated key is skipped, the first one wins. Keeps expand order. */
export function uniqueGeneratedNodes(nodes: NavigationGeneratedNode[]): NavigationGeneratedNode[] {
    const result: NavigationGeneratedNode[] = [];
    const seenKeys = new Set<string>();
    for (const generated of nodes) {
        if (!generated.key || seenKeys.has(generated.key)) {
            continue;
        }
        seenKeys.add(generated.key);
        result.push(generated);
    }
    return result;
}
