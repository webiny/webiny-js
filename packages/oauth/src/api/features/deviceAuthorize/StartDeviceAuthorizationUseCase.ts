import { Result } from "@webiny/feature/api";
import { PublicUrls } from "@webiny/api-core/features/publicUrls/index.js";
import { DEFAULT_DEVICE_POLL_INTERVAL, DEVICE_CODE_GRANT } from "~/api/domain/constants.js";
import { AdminUrlUnknownError } from "~/api/domain/errors.js";
import { OAuthProtocolError } from "~/api/domain/OAuthProtocolError.js";
import { OpaqueToken } from "~/api/domain/OpaqueToken.js";
import { OAuthScope } from "~/api/domain/OAuthScope.js";
import { RedirectUri } from "~/api/domain/RedirectUri.js";
import type { DeviceAuthorization } from "~/api/domain/types.js";
import { UserCode } from "~/api/domain/UserCode.js";
import { OAuthClients } from "~/api/features/clients/abstractions.js";
import { authenticateClient } from "~/api/features/clients/authenticateClient.js";
import { OAuthConfig } from "~/api/features/config/abstractions.js";
import { DeviceAuthorizationRepository } from "~/api/features/deviceAuthorizations/abstractions.js";
import { StartDeviceAuthorizationUseCase as UseCaseAbstraction } from "./abstractions.js";

// Admin's Device page.
const ADMIN_DEVICE_PATH = "/device";

// A new user code that a waiting login already has is drawn again, this many times at most.
const USER_CODE_ATTEMPTS = 5;

class StartDeviceAuthorizationUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private clients: OAuthClients.Interface,
        private deviceAuthorizations: DeviceAuthorizationRepository.Interface,
        private publicUrls: PublicUrls.Interface,
        private config: OAuthConfig.Interface
    ) {}

    async execute(params: Record<string, string>) {
        const client = authenticateClient(this.clients, params.client_id, DEVICE_CODE_GRANT);
        if (client.isFail()) {
            return Result.fail(client.error);
        }

        const scope = OAuthScope.parse(params.scope);
        if (scope.isFail()) {
            return Result.fail(scope.error);
        }

        const adminUrl = await this.publicUrls.getAdminUrl();
        if (!adminUrl.isKnown()) {
            return Result.fail(OAuthProtocolError.serverError(new AdminUrlUnknownError().message));
        }

        const userCode = await this.createUnusedUserCode();
        if (userCode.isFail()) {
            return Result.fail(userCode.error);
        }

        const now = Date.now();
        const lifetime = this.config.lifetimes.deviceAuthorization;
        const deviceCode = OpaqueToken.generate();
        const authorization: DeviceAuthorization = {
            deviceCodeHash: deviceCode.hash(),
            userCode: userCode.value.toString(),
            clientId: client.value.id,
            scope: scope.value.toString(),
            status: "pending",
            grantId: null,
            tenant: null,
            interval: DEFAULT_DEVICE_POLL_INTERVAL,
            lastPolledAt: null,
            createdAt: now,
            expiresAt: now + lifetime * 1000
        };
        const saved = await this.deviceAuthorizations.create(authorization);
        if (saved.isFail()) {
            return Result.fail(OAuthProtocolError.serverError(saved.error.message));
        }

        const verificationUri = adminUrl.join(ADMIN_DEVICE_PATH);
        const shownCode = userCode.value.toDisplay();
        const response: UseCaseAbstraction.Response = {
            device_code: deviceCode.toString(),
            user_code: shownCode,
            verification_uri: verificationUri,
            verification_uri_complete: RedirectUri.from(verificationUri).withParams({
                user_code: shownCode
            }),
            expires_in: lifetime,
            interval: DEFAULT_DEVICE_POLL_INTERVAL
        };
        return Result.ok(response);
    }

    private async createUnusedUserCode(): Promise<Result<UserCode, OAuthProtocolError>> {
        for (let attempt = 0; attempt < USER_CODE_ATTEMPTS; attempt++) {
            const candidate = UserCode.generate();
            const existing = await this.deviceAuthorizations.getByUserCode(candidate.toString());
            if (existing.isFail()) {
                return Result.fail(OAuthProtocolError.serverError(existing.error.message));
            }
            if (!existing.value) {
                return Result.ok(candidate);
            }
        }
        return Result.fail(
            OAuthProtocolError.serverError("Couldn't create a unique user code. Try again.")
        );
    }
}

export const StartDeviceAuthorizationUseCase = UseCaseAbstraction.createImplementation({
    implementation: StartDeviceAuthorizationUseCaseImpl,
    dependencies: [OAuthClients, DeviceAuthorizationRepository, PublicUrls, OAuthConfig]
});
