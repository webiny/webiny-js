import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ListFolderPermissionsTargetsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListFolderPermissionsTargetsGateway } from "./abstractions.js";

/*
 * A pass-through use case: there is no repository, so it turns the gateway's error into a failed
 * `Result` itself.
 */
class ListFolderPermissionsTargetsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ListFolderPermissionsTargetsGateway.Interface) {}

    async execute(): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute());
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ListFolderPermissionsTargetsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListFolderPermissionsTargetsUseCaseImpl,
    dependencies: [ListFolderPermissionsTargetsGateway]
});
