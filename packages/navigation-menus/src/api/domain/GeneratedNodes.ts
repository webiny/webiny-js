import type { NavigationGeneratedNode } from "~/api/contracts/index.js";

/** The nodes a node type generates when it expands. */
export class GeneratedNodes {
    /** Node ids must be unique: an empty or repeated key is skipped, the first one wins. Keeps expand order. */
    static unique(nodes: NavigationGeneratedNode[]): NavigationGeneratedNode[] {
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
}
