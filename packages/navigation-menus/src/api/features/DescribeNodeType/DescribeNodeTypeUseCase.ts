import { Result } from "@webiny/feature/api";
import { DescribeNodeTypeUseCase as UseCaseAbstraction } from "./abstractions.js";
import { NodeTypeRegistry } from "~/api/features/NodeTypeRegistry/abstractions.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { NavigationMenuNotFoundError } from "~/api/domain/errors.js";

class DescribeNodeTypeUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly nodeTypes: NodeTypeRegistry.Interface
    ) {}

    async execute(
        input: UseCaseAbstraction.Input
    ): Promise<Result<UseCaseAbstraction.Output, UseCaseAbstraction.Error>> {
        if (
            !(await this.permissions.canRead("menu")) &&
            !(await this.permissions.canRead("settings"))
        ) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }
        const nodeType = this.nodeTypes.get(input.type);
        if (!nodeType?.describe) {
            return Result.fail(new NavigationMenuNotFoundError(input.type));
        }
        try {
            const description = await nodeType.describe(input.input ?? {});
            return Result.ok(description);
        } catch (error) {
            return Result.fail(error);
        }
    }
}

export const DescribeNodeTypeUseCase = UseCaseAbstraction.createImplementation({
    implementation: DescribeNodeTypeUseCaseImpl,
    dependencies: [NavigationMenuPermissions, NodeTypeRegistry]
});
