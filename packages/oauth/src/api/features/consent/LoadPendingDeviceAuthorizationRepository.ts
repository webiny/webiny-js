import { Result } from "@webiny/feature/api";
import { DeviceAuthorizationNotFoundError } from "~/api/domain/errors.js";
import { UserCode } from "~/api/domain/UserCode.js";
import { OAuthClients } from "~/api/features/clients/abstractions.js";
import { DeviceAuthorizationRepository } from "~/api/features/deviceAuthorizations/abstractions.js";
import { LoadPendingDeviceAuthorizationRepository as RepositoryAbstraction } from "./abstractions.js";

class LoadPendingDeviceAuthorizationRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private deviceAuthorizations: DeviceAuthorizationRepository.Interface,
        private clients: OAuthClients.Interface
    ) {}

    async load(userCode: string) {
        const code = UserCode.parse(userCode);
        if (!code) {
            return Result.fail(new DeviceAuthorizationNotFoundError(userCode));
        }

        const stored = await this.deviceAuthorizations.getByUserCode(code.toString());
        if (stored.isFail()) {
            return Result.fail(stored.error);
        }

        const authorization = stored.value;
        const client = authorization ? this.clients.get(authorization.clientId) : null;
        if (!authorization || authorization.status !== "pending" || !client) {
            return Result.fail(new DeviceAuthorizationNotFoundError(userCode));
        }
        return Result.ok({ authorization, client });
    }
}

export const LoadPendingDeviceAuthorizationRepository = RepositoryAbstraction.createImplementation({
    implementation: LoadPendingDeviceAuthorizationRepositoryImpl,
    dependencies: [DeviceAuthorizationRepository, OAuthClients]
});
