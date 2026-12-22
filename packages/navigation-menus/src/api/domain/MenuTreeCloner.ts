import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { MappedNodeData } from "./MappedNodeData.js";
import { CopyTargetTitle } from "./CopyTargetTitle.js";
import type { NodeTypeLookup } from "./NodeTypeLookup.js";
import { MenuNodeSyncFields } from "./MenuNodeSyncFields.js";
import { MenuTree } from "./MenuTree.js";
import { NodeTextHash } from "./NodeTextHash.js";

export interface MenuTreeClonerInput {
    sourceTree: NavigationMenuNode[];
    mapped: MappedNodeData;
    getType: NodeTypeLookup;
    translatableFieldIds: string[];
}

/** Clones a source menu tree, or one of its nodes, into a language copy. */
export class MenuTreeCloner {
    static cloneTree(input: MenuTreeClonerInput): NavigationMenuNode[] {
        const sourceNodes = MenuTree.toSourceTree(input.sourceTree);
        return MenuTreeCloner.cloneNodes(sourceNodes, input);
    }

    static cloneNode(node: NavigationMenuNode, input: MenuTreeClonerInput): NavigationMenuNode {
        const clone: NavigationMenuNode = {
            ...MenuNodeSyncFields.strip(node),
            children: [],
            sourceNodeId: node.id,
            sourceTextHash: NodeTextHash.from(node, input.translatableFieldIds).toString()
        };

        const mapped = input.mapped.get(node.id);
        if (mapped === null) {
            clone.missingTranslation = true;
        } else if (mapped) {
            clone.data = mapped.data;
        }
        const targetTitle = CopyTargetTitle.of(node, mapped);
        if (targetTitle === undefined) {
            delete clone.targetTitle;
        } else {
            clone.targetTitle = targetTitle;
        }
        if (MenuTreeCloner.needsTranslation(node, input)) {
            clone.needsTranslation = true;
        }
        return clone;
    }

    private static cloneNodes(
        nodes: NavigationMenuNode[],
        input: MenuTreeClonerInput
    ): NavigationMenuNode[] {
        return nodes.map(node => ({
            ...MenuTreeCloner.cloneNode(node, input),
            children: MenuTreeCloner.cloneNodes(node.children, input)
        }));
    }

    private static needsTranslation(node: NavigationMenuNode, input: MenuTreeClonerInput): boolean {
        if (node.title) {
            return true;
        }
        const hasTranslatableField = input.translatableFieldIds.some(fieldId => {
            const value = node.extensions[fieldId];
            return value !== undefined && value !== null && value !== "";
        });
        if (hasTranslatableField) {
            return true;
        }
        if (node.overrides && Object.keys(node.overrides).length > 0) {
            return true;
        }
        const type = input.getType(node.type);
        return !!type && !type.languageAware && node.expandPlacement !== "inline";
    }
}
