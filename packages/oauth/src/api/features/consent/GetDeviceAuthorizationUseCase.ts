import { Result } from "@webiny/feature/api";
import { UserCode } from "~/api/domain/UserCode.js";
import { ConsentingUser, LoadPendingDeviceAuthorizationRepository } from "./abstractions.js";
import { GetDeviceAuthorizationUseCase as UseCaseAbstraction } from "./abstractions.js";

class GetDeviceAuthorizationUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private consentingUser: ConsentingUser.Interface,
        private loadPending: LoadPendingDeviceAuthorizationRepository.Interface
    ) {}

    async execute(userCode: string) {
        const user = await this.consentingUser.get();
        if (user.isFail()) {
            return Result.fail(user.error);
        }

        const pending = await this.loadPending.load(userCode);
        if (pending.isFail()) {
            return Result.fail(pending.error);
        }

        const { authorization, client } = pending.value;
        const tenants = await this.consentingUser.listTenants(user.value);

        const details: UseCaseAbstraction.Details = {
            userCode: UserCode.fromStored(authorization.userCode).toDisplay(),
            clientId: client.id,
            clientName: client.name,
            clientRegistration: client.registration,
            clientLogoUri: client.logoUri,
            clientUri: client.clientUri,
            tenant: user.value.tenant,
            tenants,
            expiresAt: new Date(authorization.expiresAt).toISOString()
        };
        return Result.ok(details);
    }
}

export const GetDeviceAuthorizationUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetDeviceAuthorizationUseCaseImpl,
    dependencies: [ConsentingUser, LoadPendingDeviceAuthorizationRepository]
});
