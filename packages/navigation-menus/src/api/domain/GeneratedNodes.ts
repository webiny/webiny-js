import type { NavigationGeneratedNode } from "~/api/contracts/index.js";

export class GeneratedNodes {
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
