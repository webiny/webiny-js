import {
    CheckMenuSlugGateway,
    CheckMenuSlugUseCase as UseCaseAbstraction
} from "./abstractions.js";
import type { MenuSlugCheck } from "./abstractions.js";

class CheckMenuSlugUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: CheckMenuSlugGateway.Interface) {}

    async execute(slug: string): Promise<MenuSlugCheck> {
        return this.gateway.execute(slug);
    }
}

export const CheckMenuSlugUseCase = UseCaseAbstraction.createImplementation({
    implementation: CheckMenuSlugUseCaseImpl,
    dependencies: [CheckMenuSlugGateway]
});
