import { Result } from "@webiny/feature/api";
import { DeviceLoginFlow as Abstraction } from "./abstractions.js";
import { OAuthServerClient } from "~/features/oauthServer/abstractions.js";
import { Output } from "~/features/output/abstractions.js";
import { CtlRuntime } from "~/features/runtime/abstractions.js";
import { LoginExpiredError } from "~/domain/errors.js";
import { OAuthServerError } from "~/domain/errors.js";
import type { AuthorizationServerMetadata } from "~/domain/AuthorizationServerMetadata.js";
import type { Credentials } from "~/domain/Credentials.js";
import type { CtlError } from "~/domain/errors.js";

class DeviceLoginFlowImpl implements Abstraction.Interface {
    constructor(
        private oauth: OAuthServerClient.Interface,
        private output: Output.Interface,
        private runtime: CtlRuntime.Interface
    ) {}

    async run(metadata: AuthorizationServerMetadata): Promise<Result<Credentials, CtlError<any>>> {
        const endpoint = metadata.deviceAuthorizationEndpoint;
        if (!endpoint) {
            return Result.fail(
                OAuthServerError.invalidResponse(
                    "This Webiny API doesn't offer device logins. Run webinyctl login without --device."
                )
            );
        }

        const started = await this.oauth.startDeviceAuthorization(endpoint);
        if (started.isFail()) {
            return Result.fail(started.error);
        }
        let device = started.value;

        this.output.notice(
            `To log in, open ${device.pageToOpen} and confirm the code ${device.userCode}, then choose Allow.`,
            {
                event: "device_code",
                userCode: device.userCode,
                verificationUri: device.verificationUri,
                verificationUriComplete: device.pageToOpen,
                expiresAt: device.expiresAt.toISOString()
            }
        );

        while (!device.hasExpired(this.runtime.now())) {
            await this.runtime.sleep(device.intervalMs);

            const poll = await this.oauth.pollDeviceAuthorization(metadata.tokenEndpoint, device);
            if (poll.isFail()) {
                return Result.fail(poll.error);
            }
            if (poll.value.status === "approved") {
                return Result.ok(poll.value.credentials);
            }
            if (poll.value.status === "slowDown") {
                device = device.slowedDown();
            }
        }

        return Result.fail(
            new LoginExpiredError(
                "The device code expired before it was approved. Run the login again."
            )
        );
    }
}

export const DeviceLoginFlow = Abstraction.createImplementation({
    implementation: DeviceLoginFlowImpl,
    dependencies: [OAuthServerClient, Output, CtlRuntime]
});
