import { Result } from "@webiny/feature/api";
import { DeviceAuthorizationNotFoundError } from "~/api/domain/errors.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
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
        if (!authorization || authorization.status !== "pending") {
            return Result.fail(new DeviceAuthorizationNotFoundError(userCode));
        }

        const client = await this.clients.get(authorization.clientId);
        if (client.isFail()) {
            if (client.error instanceof OAuthPersistenceError) {
                return Result.fail(client.error);
            }
            return Result.fail(new DeviceAuthorizationNotFoundError(userCode));
        }
        return Result.ok({ authorization, client: client.value });
    }
}

export const LoadPendingDeviceAuthorizationRepository = RepositoryAbstraction.createImplementation({
    implementation: LoadPendingDeviceAuthorizationRepositoryImpl,
    dependencies: [DeviceAuthorizationRepository, OAuthClients]
});
