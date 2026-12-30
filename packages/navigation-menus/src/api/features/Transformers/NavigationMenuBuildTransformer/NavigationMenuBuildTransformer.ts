import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import { NavigationMenuBuildTransformer as TransformerAbstraction } from "./abstractions.js";
import { MenuStoredJson } from "~/api/domain/MenuStoredJson.js";
import type { FlatNode } from "~/api/domain/FlatNodes.js";
import type { ResolvedNavigationNode } from "~/api/domain/resolvedMenu.js";
import type { NavigationBuildFingerprint } from "~/api/domain/resolvedMenu.js";
import type { NavigationMenuBuild } from "~/api/domain/NavigationMenuBuild.js";
import type { NavigationMenuBuildValues } from "~/api/domain/NavigationMenuBuild.js";

class NavigationMenuBuildTransformerImpl implements TransformerAbstraction.Interface {
    public fromStorage(entry: CmsEntry<NavigationMenuBuildValues>): NavigationMenuBuild {
        const resolvedNodes = MenuStoredJson.parse<FlatNode<ResolvedNavigationNode>[]>(
            entry.values.resolvedNodes,
            "resolvedNodes",
            []
        );
        const fingerprint = MenuStoredJson.parse<NavigationBuildFingerprint>(
            entry.values.fingerprint,
            "fingerprint",
            { nodeTypes: {}, nodeFields: "", settings: "", contributions: {} }
        );
        const nodeIssues = MenuStoredJson.parse<NavigationMenuBuild["nodeIssues"]>(
            entry.values.nodeIssues,
            "nodeIssues",
            {}
        );
        return {
            menuId: entry.values.menuId,
            groupId: entry.values.groupId,
            slug: entry.values.slug,
            language: entry.values.language || undefined,
            fingerprint,
            resolvedNodes,
            nodeIssues,
            generatedWatchIds: entry.values.generatedWatchIds ?? [],
            targetTitles: entry.values.targetTitles || "{}",
            builtAt: entry.values.builtAt
        };
    }

    public toStorage(record: NavigationMenuBuild): NavigationMenuBuildValues {
        return {
            menuId: record.menuId,
            groupId: record.groupId,
            slug: record.slug,
            language: record.language ?? "",
            fingerprint: JSON.stringify(record.fingerprint),
            resolvedNodes: JSON.stringify(record.resolvedNodes),
            nodeIssues: JSON.stringify(record.nodeIssues),
            generatedWatchIds: record.generatedWatchIds,
            targetTitles: record.targetTitles,
            builtAt: record.builtAt
        };
    }
}

export const NavigationMenuBuildTransformer = TransformerAbstraction.createImplementation({
    implementation: NavigationMenuBuildTransformerImpl,
    dependencies: []
});
