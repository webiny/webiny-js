import { Result } from "@webiny/feature/api";
import { AuthorizationRequestNotFoundError } from "~/api/domain/errors.js";
import { AuthorizationRequestRepository } from "~/api/features/authorizationRequests/abstractions.js";
import { OAuthClients } from "~/api/features/clients/abstractions.js";
import { LoadAuthorizationRequestRepository as RepositoryAbstraction } from "./abstractions.js";

class LoadAuthorizationRequestRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private requests: AuthorizationRequestRepository.Interface,
        private clients: OAuthClients.Interface
    ) {}

    async load(id: string) {
        const stored = await this.requests.get(id);
        if (stored.isFail()) {
            return Result.fail(stored.error);
        }

        const client = stored.value ? this.clients.get(stored.value.clientId) : null;
        if (!stored.value || !client) {
            return Result.fail(new AuthorizationRequestNotFoundError(id));
        }
        return Result.ok({ request: stored.value, client });
    }
}

export const LoadAuthorizationRequestRepository = RepositoryAbstraction.createImplementation({
    implementation: LoadAuthorizationRequestRepositoryImpl,
    dependencies: [AuthorizationRequestRepository, OAuthClients]
});
