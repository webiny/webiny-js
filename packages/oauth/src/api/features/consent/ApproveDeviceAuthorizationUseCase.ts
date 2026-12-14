import { Result } from "@webiny/feature/api";
import { EventPublisher } from "@webiny/api-core/features/eventPublisher/index.js";
import { Grant } from "~/api/domain/Grant.js";
import { GrantTenants } from "~/api/domain/GrantTenants.js";
import { UserCode } from "~/api/domain/UserCode.js";
import { OAuthConfig } from "~/api/features/config/abstractions.js";
import { UpdateDeviceAuthorizationUseCase } from "~/api/features/deviceAuthorizations/updateDeviceAuthorization/index.js";
import { GrantAfterApproveEvent } from "./events.js";
import { ConsentingUser, LoadPendingDeviceAuthorizationRepository } from "./abstractions.js";
import { SaveGrantRepository } from "./abstractions.js";
import { ApproveDeviceAuthorizationUseCase as UseCaseAbstraction } from "./abstractions.js";

class ApproveDeviceAuthorizationUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private consentingUser: ConsentingUser.Interface,
        private loadPending: LoadPendingDeviceAuthorizationRepository.Interface,
        private saveGrant: SaveGrantRepository.Interface,
        private updateAuthorization: UpdateDeviceAuthorizationUseCase.Interface,
        private config: OAuthConfig.Interface,
        private eventPublisher: EventPublisher.Interface
    ) {}

    async execute(userCode: string, tenantIds: string[]) {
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

        const pending = await this.loadPending.load(userCode);
        if (pending.isFail()) {
            return Result.fail(pending.error);
        }

        const { authorization, client } = pending.value;
        const grant = Grant.create({
            client,
            tenants: tenants.value,
            identity: user.value.identity,
            scope: authorization.scope,
            resource: authorization.resource,
            // A device has no redirect: it polls for its tokens.
            redirectHost: null,
            now: Date.now(),
            lifetime: this.config.lifetimes.grant
        });
        const savedGrant = await this.saveGrant.save(grant, client);
        if (savedGrant.isFail()) {
            return Result.fail(savedGrant.error);
        }
        await this.eventPublisher.publish(new GrantAfterApproveEvent({ grant }));

        const updated = await this.updateAuthorization.execute(authorization.deviceCodeHash, {
            status: "approved",
            grantId: grant.id
        });
        if (updated.isFail()) {
            return Result.fail(updated.error);
        }

        const decision: UseCaseAbstraction.Decision = {
            userCode: UserCode.fromStored(authorization.userCode).toDisplay(),
            status: "approved"
        };
        return Result.ok(decision);
    }
}

export const ApproveDeviceAuthorizationUseCase = UseCaseAbstraction.createImplementation({
    implementation: ApproveDeviceAuthorizationUseCaseImpl,
    dependencies: [
        ConsentingUser,
        LoadPendingDeviceAuthorizationRepository,
        SaveGrantRepository,
        UpdateDeviceAuthorizationUseCase,
        OAuthConfig,
        EventPublisher
    ]
});
