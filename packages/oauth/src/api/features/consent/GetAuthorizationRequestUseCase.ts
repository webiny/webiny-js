import { Result } from "@webiny/feature/api";
import { RedirectUri } from "~/api/domain/RedirectUri.js";
import { ConsentingUser, LoadAuthorizationRequestRepository } from "./abstractions.js";
import { GetAuthorizationRequestUseCase as UseCaseAbstraction } from "./abstractions.js";

class GetAuthorizationRequestUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private consentingUser: ConsentingUser.Interface,
        private loadRequest: LoadAuthorizationRequestRepository.Interface
    ) {}

    async execute(id: string) {
        const user = await this.consentingUser.get();
        if (user.isFail()) {
            return Result.fail(user.error);
        }

        const pending = await this.loadRequest.load(id);
        if (pending.isFail()) {
            return Result.fail(pending.error);
        }

        const { request, client } = pending.value;
        const tenants = await this.consentingUser.listTenants(user.value);

        const details: UseCaseAbstraction.Details = {
            id: request.id,
            clientId: client.id,
            clientName: client.name,
            clientRegistration: client.registration,
            clientLogoUri: client.logoUri,
            clientUri: client.clientUri,
            redirectHost: RedirectUri.from(request.redirectUri).host(),
            tenant: user.value.tenant,
            tenants,
            expiresAt: new Date(request.expiresAt).toISOString()
        };
        return Result.ok(details);
    }
}

export const GetAuthorizationRequestUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetAuthorizationRequestUseCaseImpl,
    dependencies: [ConsentingUser, LoadAuthorizationRequestRepository]
});
