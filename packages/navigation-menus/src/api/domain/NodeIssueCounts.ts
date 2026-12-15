import type { NavigationNodeIssues } from "./resolvedMenu.js";

export interface MenuNodeIssueCounts {
    broken: number;
    urlNotBuilt: number;
    unknownType: number;
    queryInvalid: number;
}

/** The node issues of a menu build, counted per kind. */
export class NodeIssueCounts {
    /**
     * Counts nodes, not issues: notLive → broken; urlNotBuilt or generatedUrlNotBuilt → urlNotBuilt.
     */
    static count(issues: NavigationNodeIssues): MenuNodeIssueCounts {
        const counts: MenuNodeIssueCounts = {
            broken: 0,
            urlNotBuilt: 0,
            unknownType: 0,
            queryInvalid: 0
        };
        for (const nodeIssues of Object.values(issues)) {
            const codesList = nodeIssues.map(issue => issue.code);
            const codes = new Set(codesList);
            if (codes.has("notLive")) {
                counts.broken++;
            }
            if (codes.has("urlNotBuilt") || codes.has("generatedUrlNotBuilt")) {
                counts.urlNotBuilt++;
            }
            if (codes.has("unknownType")) {
                counts.unknownType++;
            }
            if (codes.has("queryInvalid")) {
                counts.queryInvalid++;
            }
        }
        return counts;
    }
}
