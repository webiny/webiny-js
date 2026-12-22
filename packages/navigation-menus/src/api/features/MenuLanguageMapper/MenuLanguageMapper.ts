import { Result } from "@webiny/feature/api";
import { forEachWithConcurrency } from "@webiny/utils";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { MenuLanguageMapper as MenuLanguageMapperAbstraction } from "./abstractions.js";
import { NodeTypeRegistry } from "~/api/features/NodeTypeRegistry/abstractions.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { MappedNode } from "~/api/domain/MappedNodeData.js";
import type { MappedNodeData } from "~/api/domain/MappedNodeData.js";

const CONCURRENCY = 5;

class MenuLanguageMapperImpl implements MenuLanguageMapperAbstraction.Interface {
    public constructor(private readonly nodeTypes: NodeTypeRegistry.Interface) {}

    public async execute(
        nodes: NavigationMenuNode[],
        language: string
    ): Promise<Result<MappedNodeData, NavigationMenuPersistenceError>> {
        const mapped: MappedNodeData = new Map();
        const byType = new Map<string, NavigationMenuNode[]>();
        for (const node of nodes) {
            const list = byType.get(node.type);
            if (list) {
                list.push(node);
            } else {
                byType.set(node.type, [node]);
            }
        }

        const mappable: Array<[string, NavigationMenuNode[]]> = [];
        for (const [type, typeNodes] of byType) {
            if (this.nodeTypes.get(type)?.mapToLanguage) {
                mappable.push([type, typeNodes]);
            } else {
                for (const node of typeNodes) {
                    mapped.set(node.id, { data: node.data });
                }
            }
        }

        let failure: unknown = undefined;
        await forEachWithConcurrency(mappable, CONCURRENCY, async ([type, typeNodes]) => {
            try {
                const mappings = await this.nodeTypes.get(type)!.mapToLanguage!(
                    typeNodes,
                    language
                );
                const byIdEntries = mappings.map((mapping): [string, MappedNode | null] => {
                    if (mapping.data === null) {
                        return [mapping.nodeId, null];
                    }
                    return [mapping.nodeId, { data: mapping.data, title: mapping.title }];
                });
                const byId = new Map(byIdEntries);
                for (const node of typeNodes) {
                    mapped.set(node.id, byId.get(node.id) ?? null);
                }
            } catch (error) {
                failure ??= error;
            }
        });

        if (failure !== undefined) {
            return Result.fail(NavigationMenuPersistenceError.from(failure));
        }
        return Result.ok(mapped);
    }
}

export const MenuLanguageMapper = MenuLanguageMapperAbstraction.createImplementation({
    implementation: MenuLanguageMapperImpl,
    dependencies: [NodeTypeRegistry]
});
