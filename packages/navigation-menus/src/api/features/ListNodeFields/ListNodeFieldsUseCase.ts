import { Result } from "@webiny/feature/api";
import { ListNodeFieldsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { NodeFieldRegistry } from "~/api/features/NodeFields/abstractions/index.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";

class ListNodeFieldsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly nodeFields: NodeFieldRegistry.Interface
    ) {}

    async execute(): Promise<Result<UseCaseAbstraction.Output, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canRead("menu"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }
        return Result.ok({
            fields: this.nodeFields.list(),
            layout: this.nodeFields.layout()
        });
    }
}

export const ListNodeFieldsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListNodeFieldsUseCaseImpl,
    dependencies: [NavigationMenuPermissions, NodeFieldRegistry]
});
