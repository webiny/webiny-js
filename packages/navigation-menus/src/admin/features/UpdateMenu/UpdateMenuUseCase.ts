import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";
import { UpdateMenuGateway, UpdateMenuUseCase as UseCaseAbstraction } from "./abstractions.js";
import type { UpdateMenuInput } from "./abstractions.js";

class UpdateMenuUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: UpdateMenuGateway.Interface) {}

    async execute(input: UpdateMenuInput): Promise<MenuWriteResult> {
        return this.gateway.execute(input);
    }
}

export const UpdateMenuUseCase = UseCaseAbstraction.createImplementation({
    implementation: UpdateMenuUseCaseImpl,
    dependencies: [UpdateMenuGateway]
});
