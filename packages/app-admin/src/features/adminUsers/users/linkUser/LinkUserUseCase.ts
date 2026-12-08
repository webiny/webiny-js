import { LinkUserGateway } from "./abstractions/index.js";
import { LinkUserUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { type ILinkUserUseCaseParams } from "./abstractions/index.js";
import { type ILinkUserUseCaseResult } from "./abstractions/index.js";

class LinkUserUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: LinkUserGateway.Interface) {}

    async execute(params: ILinkUserUseCaseParams): Promise<ILinkUserUseCaseResult> {
        return this.gateway.execute(params);
    }
}

export const LinkUserUseCase = UseCaseAbstraction.createImplementation({
    implementation: LinkUserUseCaseImpl,
    dependencies: [LinkUserGateway]
});
