import { Result } from "@webiny/feature/api";
import { AuthorizationRequestNotFoundError } from "~/api/domain/errors.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import { GetAuthorizationRequestByIdUseCase } from "~/api/features/authorizationRequests/getAuthorizationRequestById/index.js";
import { OAuthClients } from "~/api/features/clients/abstractions.js";
import { LoadAuthorizationRequestRepository as RepositoryAbstraction } from "./abstractions.js";

class LoadAuthorizationRequestRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private getRequest: GetAuthorizationRequestByIdUseCase.Interface,
        private clients: OAuthClients.Interface
    ) {}

    async load(id: string) {
        const stored = await this.getRequest.execute(id);
        if (stored.isFail()) {
            return Result.fail(stored.error);
        }

        const request = stored.value;
        if (!request) {
            return Result.fail(new AuthorizationRequestNotFoundError(id));
        }

        // A client that is gone, or whose metadata document can't be read any more, can't be approved.
        const client = await this.clients.get(request.clientId);
        if (client.isFail()) {
            if (client.error instanceof OAuthPersistenceError) {
                return Result.fail(client.error);
            }
            return Result.fail(new AuthorizationRequestNotFoundError(id));
        }
        return Result.ok({ request, client: client.value });
    }
}

export const LoadAuthorizationRequestRepository = RepositoryAbstraction.createImplementation({
    implementation: LoadAuthorizationRequestRepositoryImpl,
    dependencies: [GetAuthorizationRequestByIdUseCase, OAuthClients]
});
