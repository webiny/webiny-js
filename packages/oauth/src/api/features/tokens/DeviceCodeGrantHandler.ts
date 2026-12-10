import { Result } from "@webiny/feature/api";
import { DEVICE_CODE_GRANT } from "~/api/domain/constants.js";
import { OAuthProtocolError } from "~/api/domain/OAuthProtocolError.js";
import type { OAuthClient } from "~/api/domain/OAuthClient.js";
import { OpaqueToken } from "~/api/domain/OpaqueToken.js";
import { GetDeviceAuthorizationByDeviceCodeUseCase } from "~/api/features/deviceAuthorizations/getDeviceAuthorizationByDeviceCode/index.js";
import { UpdateDeviceAuthorizationUseCase } from "~/api/features/deviceAuthorizations/updateDeviceAuthorization/index.js";
import { DeleteDeviceAuthorizationUseCase } from "~/api/features/deviceAuthorizations/deleteDeviceAuthorization/index.js";
import { GetGrantUseCase } from "~/api/features/grants/getGrant/index.js";
import { GrantTokens, TokenGrantHandler } from "./abstractions.js";

type Outcome = Result<TokenGrantHandler.Response, OAuthProtocolError>;

// RFC 8628 §3.5: each `slow_down` adds 5 seconds to the interval.
const SLOW_DOWN_STEP = 5;

// How much sooner than the interval a poll may arrive and still count: clocks and networks jitter.
const POLL_TOLERANCE_MS = 1000;

/** `grant_type=urn:ietf:params:oauth:grant-type:device_code` (RFC 8628 §3.4 and §3.5). */
class DeviceCodeGrantHandlerImpl implements TokenGrantHandler.Interface {
    readonly grantType = DEVICE_CODE_GRANT;

    constructor(
        private getAuthorization: GetDeviceAuthorizationByDeviceCodeUseCase.Interface,
        private updateAuthorization: UpdateDeviceAuthorizationUseCase.Interface,
        private deleteAuthorization: DeleteDeviceAuthorizationUseCase.Interface,
        private getGrant: GetGrantUseCase.Interface,
        private grantTokens: GrantTokens.Interface
    ) {}

    async handle(client: OAuthClient, params: TokenGrantHandler.Params, issuer: string) {
        const deviceCode = params.device_code;
        if (!deviceCode) {
            return Result.fail(
                OAuthProtocolError.invalidRequest("The device_code parameter is missing.")
            );
        }

        const deviceCodeHash = OpaqueToken.from(deviceCode).hash();
        const stored = await this.getAuthorization.execute(deviceCodeHash);
        if (stored.isFail()) {
            return Result.fail(OAuthProtocolError.serverError(stored.error.message));
        }
        // An expired login reads as missing, and a finished one is deleted: either way, start over.
        if (!stored.value) {
            return Result.fail(OAuthProtocolError.expiredToken());
        }

        const authorization = stored.value;
        if (authorization.clientId !== client.id) {
            return Result.fail(
                OAuthProtocolError.invalidGrant("The device code was issued to another client.")
            );
        }

        const now = Date.now();

        if (authorization.status === "pending") {
            const sinceLastPoll =
                authorization.lastPolledAt === null ? null : now - authorization.lastPolledAt;
            const tooSoon =
                sinceLastPoll !== null &&
                sinceLastPoll < authorization.interval * 1000 - POLL_TOLERANCE_MS;

            const interval = tooSoon
                ? authorization.interval + SLOW_DOWN_STEP
                : authorization.interval;
            const updated = await this.updateAuthorization.execute(deviceCodeHash, {
                interval,
                lastPolledAt: now
            });
            if (updated.isFail()) {
                return Result.fail(OAuthProtocolError.serverError(updated.error.message));
            }

            if (tooSoon) {
                return Result.fail(OAuthProtocolError.slowDown(interval));
            }
            return Result.fail(OAuthProtocolError.authorizationPending());
        }

        if (authorization.status === "denied" || !authorization.grantId) {
            const denied = OAuthProtocolError.accessDenied("The login was denied in Admin.");
            return this.finish(deviceCodeHash, Result.fail(denied));
        }

        const grant = await this.getGrant.execute(authorization.grantId);
        if (grant.isFail()) {
            return Result.fail(OAuthProtocolError.serverError(grant.error.message));
        }
        if (!grant.value?.isUsable(now)) {
            const unusable = OAuthProtocolError.invalidGrant(
                "The login was revoked or has expired. Sign in again."
            );
            return this.finish(deviceCodeHash, Result.fail(unusable));
        }

        // Refused without spending the device code: the client may retry without the `resource`.
        const resource = grant.value.servesResource(params.resource, issuer);
        if (resource.isFail()) {
            return Result.fail(resource.error);
        }

        /*
         * The device code is deleted only once the tokens are out: a failure before that leaves it
         * approved, so the client's retry can still redeem it.
         */
        const issued = await this.grantTokens.issue(grant.value, issuer);
        if (issued.isFail()) {
            return issued;
        }
        return this.finish(deviceCodeHash, issued);
    }

    // The device code has done its job, approved or denied: it can't be redeemed again.
    private async finish(deviceCodeHash: string, outcome: Outcome): Promise<Outcome> {
        const deleted = await this.deleteAuthorization.execute(deviceCodeHash);
        if (deleted.isFail()) {
            return Result.fail(OAuthProtocolError.serverError(deleted.error.message));
        }
        return outcome;
    }
}

export const DeviceCodeGrantHandler = TokenGrantHandler.createImplementation({
    implementation: DeviceCodeGrantHandlerImpl,
    dependencies: [
        GetDeviceAuthorizationByDeviceCodeUseCase,
        UpdateDeviceAuthorizationUseCase,
        DeleteDeviceAuthorizationUseCase,
        GetGrantUseCase,
        GrantTokens
    ]
});
