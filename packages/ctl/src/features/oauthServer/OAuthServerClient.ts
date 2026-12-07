import { Result } from "@webiny/feature/api";
import { OAuthServerClient as Abstraction } from "./abstractions.js";
import { HttpClient } from "~/features/http/abstractions.js";
import { CtlRuntime } from "~/features/runtime/abstractions.js";
import { Credentials } from "~/domain/Credentials.js";
import { DeviceAuthorization } from "~/domain/DeviceAuthorization.js";
import { LoginDeniedError } from "~/domain/errors.js";
import { LoginExpiredError } from "~/domain/errors.js";
import { OAuthServerError } from "~/domain/errors.js";
import { CLIENT_ID } from "~/domain/constants.js";
import { SCOPE } from "~/domain/constants.js";

const DEVICE_CODE_GRANT = "urn:ietf:params:oauth:grant-type:device_code";

class OAuthServerClientImpl implements Abstraction.Interface {
    constructor(
        private http: HttpClient.Interface,
        private runtime: CtlRuntime.Interface
    ) {}

    async exchangeCode(params: {
        tokenEndpoint: string;
        code: string;
        codeVerifier: string;
        redirectUri: string;
    }) {
        return this.requestTokens(params.tokenEndpoint, {
            grant_type: "authorization_code",
            client_id: CLIENT_ID,
            code: params.code,
            code_verifier: params.codeVerifier,
            redirect_uri: params.redirectUri
        });
    }

    async refresh(tokenEndpoint: string, refreshToken: string) {
        return this.requestTokens(tokenEndpoint, {
            grant_type: "refresh_token",
            client_id: CLIENT_ID,
            refresh_token: refreshToken
        });
    }

    async startDeviceAuthorization(endpoint: string) {
        const response = await this.http.postForm(endpoint, {
            client_id: CLIENT_ID,
            scope: SCOPE
        });
        if (response.isFail()) {
            return Result.fail(response.error);
        }
        const { status, body } = response.value;
        if (status !== 200) {
            return Result.fail(OAuthServerError.fromResponse(status, body));
        }
        return DeviceAuthorization.fromResponse(body, this.runtime.now());
    }

    async pollDeviceAuthorization(tokenEndpoint: string, device: DeviceAuthorization) {
        const response = await this.http.postForm(tokenEndpoint, {
            grant_type: DEVICE_CODE_GRANT,
            client_id: CLIENT_ID,
            device_code: device.deviceCode
        });
        if (response.isFail()) {
            return Result.fail(response.error);
        }
        const { status, body } = response.value;
        if (status === 200) {
            const credentials = Credentials.fromTokenResponse(body, this.runtime.now());
            if (credentials.isFail()) {
                return Result.fail(credentials.error);
            }
            return Result.ok<Abstraction.Poll>({
                status: "approved",
                credentials: credentials.value
            });
        }

        const error = OAuthServerError.fromResponse(status, body);
        switch (error.data.error) {
            case "authorization_pending":
                return Result.ok<Abstraction.Poll>({ status: "pending" });
            case "slow_down":
                return Result.ok<Abstraction.Poll>({ status: "slowDown" });
            case "access_denied":
                return Result.fail(new LoginDeniedError());
            case "expired_token":
                return Result.fail(
                    new LoginExpiredError(
                        "The device code expired before it was approved. Run the login again."
                    )
                );
            default:
                return Result.fail(error);
        }
    }

    async revoke(endpoint: string, refreshToken: string) {
        const response = await this.http.postForm(endpoint, {
            client_id: CLIENT_ID,
            token: refreshToken,
            token_type_hint: "refresh_token"
        });
        if (response.isFail()) {
            return Result.fail(response.error);
        }
        const { status, body } = response.value;
        if (status !== 200) {
            return Result.fail(OAuthServerError.fromResponse(status, body));
        }
        return Result.ok();
    }

    private async requestTokens(tokenEndpoint: string, params: Record<string, string>) {
        const response = await this.http.postForm(tokenEndpoint, params);
        if (response.isFail()) {
            return Result.fail(response.error);
        }
        const { status, body } = response.value;
        if (status !== 200) {
            return Result.fail(OAuthServerError.fromResponse(status, body));
        }
        return Credentials.fromTokenResponse(body, this.runtime.now());
    }
}

export const OAuthServerClient = Abstraction.createImplementation({
    implementation: OAuthServerClientImpl,
    dependencies: [HttpClient, CtlRuntime]
});
