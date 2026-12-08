import { ListFolderPermissionsTargetsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListFolderPermissionsTargetsGateway } from "./abstractions.js";

class ListFolderPermissionsTargetsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ListFolderPermissionsTargetsGateway.Interface) {}

    async execute() {
        return this.gateway.execute();
    }
}

export const ListFolderPermissionsTargetsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListFolderPermissionsTargetsUseCaseImpl,
    dependencies: [ListFolderPermissionsTargetsGateway]
});
