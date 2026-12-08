import { Result } from "@webiny/feature/api";
import { LoadAuthorizationRequestRepository } from "./abstractions.js";
import { GetAuthorizationRequestClientUseCase as UseCaseAbstraction } from "./abstractions.js";

class GetAuthorizationRequestClientUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private loadRequest: LoadAuthorizationRequestRepository.Interface) {}

    async execute(id: string) {
        const pending = await this.loadRequest.load(id);
        if (pending.isFail()) {
            return Result.fail(pending.error);
        }

        const { client } = pending.value;
        const details: UseCaseAbstraction.Details = {
            clientId: client.id,
            clientName: client.name,
            clientRegistration: client.registration,
            clientLogoUri: client.logoUri,
            clientUri: client.clientUri
        };
        return Result.ok(details);
    }
}

export const GetAuthorizationRequestClientUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetAuthorizationRequestClientUseCaseImpl,
    dependencies: [LoadAuthorizationRequestRepository]
});
