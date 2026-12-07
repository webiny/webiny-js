import {
    UpdateRoleUseCase as UseCaseAbstraction,
    UpdateRoleRepository,
    type IUpdateRoleData
} from "./abstractions.js";

class UpdateRoleUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: UpdateRoleRepository.Interface) {}

    async execute(id: string, data: IUpdateRoleData): UseCaseAbstraction.Return {
        return this.repository.execute(id, data);
    }
}

export const UpdateRoleUseCase = UseCaseAbstraction.createImplementation({
    implementation: UpdateRoleUseCaseImpl,
    dependencies: [UpdateRoleRepository]
});
