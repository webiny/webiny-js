import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { NavigationNodeTypeContext } from "~/api/contracts/index.js";
import type { NavigationResolvedSettings } from "~/api/contracts/index.js";
import type { SharedReads } from "~/shared/SharedReads.js";
import type { SettingsCascade } from "~/api/features/SettingsCascade/abstractions.js";

export class NodeSettings {
    private constructor(
        private readonly menuSettings: NavigationResolvedSettings,
        private readonly byNodeId: Map<string, NavigationResolvedSettings>
    ) {}

    static resolve(
        cascade: SettingsCascade.Interface,
        menuSettings: NavigationResolvedSettings,
        nodes: NavigationMenuNode[]
    ): NodeSettings {
        const byNodeId = new Map<string, NavigationResolvedSettings>();
        for (const node of nodes) {
            byNodeId.set(node.id, cascade.forNode(menuSettings, node));
        }
        return new NodeSettings(menuSettings, byNodeId);
    }

    get(nodeId: string): NavigationResolvedSettings {
        return this.byNodeId.get(nodeId) ?? this.menuSettings;
    }

    context(language: string | undefined, reads: SharedReads): NavigationNodeTypeContext {
        return {
            language,
            settings: nodeId => this.get(nodeId),
            once: (key, read) => reads.once(key, read)
        };
    }
}
