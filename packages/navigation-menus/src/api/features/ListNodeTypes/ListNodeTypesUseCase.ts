import { Result } from "@webiny/feature/api";
import { ListNodeTypesUseCase as UseCaseAbstraction } from "./abstractions.js";
import { NodeTypeRegistry } from "~/api/features/NodeTypeRegistry/abstractions.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";

class ListNodeTypesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly nodeTypes: NodeTypeRegistry.Interface
    ) {}

    async execute(): Promise<Result<UseCaseAbstraction.Output, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canRead("menu"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }
        const items = this.nodeTypes.list().map(nodeType => ({
            type: nodeType.type,
            label: nodeType.label,
            group: nodeType.group ?? null,
            languageAware: nodeType.languageAware,
            expands: nodeType.expands,
            overridableSettings: nodeType.overridableSettings ?? []
        }));
        return Result.ok(items);
    }
}

export const ListNodeTypesUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListNodeTypesUseCaseImpl,
    dependencies: [NavigationMenuPermissions, NodeTypeRegistry]
});
