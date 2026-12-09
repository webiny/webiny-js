import { Result } from "@webiny/feature/api";
import { EventPublisher } from "@webiny/api-core/features/eventPublisher/index.js";
import { Grant } from "~/api/domain/Grant.js";
import { GrantTenants } from "~/api/domain/GrantTenants.js";
import { OpaqueToken } from "~/api/domain/OpaqueToken.js";
import { RedirectUri } from "~/api/domain/RedirectUri.js";
import { AuthorizationCode } from "~/api/domain/AuthorizationCode.js";
import { CreateAuthorizationCodeUseCase } from "~/api/features/authorizationCodes/createAuthorizationCode/index.js";
import { DeleteAuthorizationRequestUseCase } from "~/api/features/authorizationRequests/deleteAuthorizationRequest/index.js";
import { OAuthConfig } from "~/api/features/config/abstractions.js";
import { GrantAfterApproveEvent } from "./events.js";
import { ConsentingUser, LoadAuthorizationRequestRepository } from "./abstractions.js";
import { SaveGrantRepository } from "./abstractions.js";
import { ApproveAuthorizationRequestUseCase as UseCaseAbstraction } from "./abstractions.js";

class ApproveAuthorizationRequestUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private consentingUser: ConsentingUser.Interface,
        private loadRequest: LoadAuthorizationRequestRepository.Interface,
        private saveGrant: SaveGrantRepository.Interface,
        private createCode: CreateAuthorizationCodeUseCase.Interface,
        private deleteRequest: DeleteAuthorizationRequestUseCase.Interface,
        private config: OAuthConfig.Interface,
        private eventPublisher: EventPublisher.Interface
    ) {}

    async execute(id: string, tenantIds: string[]) {
        const user = await this.consentingUser.get();
        if (user.isFail()) {
            return Result.fail(user.error);
        }

        const tenants = GrantTenants.create(tenantIds);
        if (tenants.isFail()) {
            return Result.fail(tenants.error);
        }

        const access = await this.consentingUser.assertCanGrant(user.value, tenants.value);
        if (access.isFail()) {
            return Result.fail(access.error);
        }

        const pending = await this.loadRequest.load(id);
        if (pending.isFail()) {
            return Result.fail(pending.error);
        }

        const { request, client } = pending.value;
        const now = Date.now();

        const grant = Grant.create({
            client,
            tenants: tenants.value,
            identity: user.value.identity,
            scope: request.scope,
            resource: request.resource,
            redirectHost: RedirectUri.from(request.redirectUri).host(),
            now,
            lifetime: this.config.lifetimes.grant
        });
        const savedGrant = await this.saveGrant.save(grant, client);
        if (savedGrant.isFail()) {
            return Result.fail(savedGrant.error);
        }
        await this.eventPublisher.publish(new GrantAfterApproveEvent({ grant }));

        const code = OpaqueToken.generate();
        const record = AuthorizationCode.create({
            codeHash: code.hash(),
            grantId: grant.id,
            clientId: client.id,
            redirectUri: request.redirectUri,
            codeChallenge: request.codeChallenge,
            now,
            lifetime: this.config.lifetimes.authorizationCode
        });
        const savedCode = await this.createCode.execute(record);
        if (savedCode.isFail()) {
            return Result.fail(savedCode.error);
        }

        // Answered: the same request can't be approved again.
        const deleted = await this.deleteRequest.execute(request.id);
        if (deleted.isFail()) {
            return Result.fail(deleted.error);
        }

        const redirectUrl = RedirectUri.from(request.redirectUri).withParams({
            code: code.toString(),
            state: request.state,
            iss: request.issuer
        });
        return Result.ok({ redirectUrl });
    }
}

export const ApproveAuthorizationRequestUseCase = UseCaseAbstraction.createImplementation({
    implementation: ApproveAuthorizationRequestUseCaseImpl,
    dependencies: [
        ConsentingUser,
        LoadAuthorizationRequestRepository,
        SaveGrantRepository,
        CreateAuthorizationCodeUseCase,
        DeleteAuthorizationRequestUseCase,
        OAuthConfig,
        EventPublisher
    ]
});
