import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    ListFolderPermissionsTargetsUseCase as UseCaseAbstraction,
    ListFolderPermissionsTargetsGateway
} from "./abstractions.js";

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
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const ListFolderPermissionsTargetsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListFolderPermissionsTargetsUseCaseImpl,
    dependencies: [ListFolderPermissionsTargetsGateway]
});
