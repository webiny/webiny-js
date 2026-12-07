import { Result } from "@webiny/feature/api";
import { BrowserLoginFlow as Abstraction } from "./abstractions.js";
import { BrowserOpener } from "~/features/browser/abstractions.js";
import { LoopbackListener } from "~/features/loopback/abstractions.js";
import { OAuthServerClient } from "~/features/oauthServer/abstractions.js";
import { Output } from "~/features/output/abstractions.js";
import { CodeVerifier } from "~/domain/CodeVerifier.js";
import { OAuthState } from "~/domain/OAuthState.js";
import { LoginDeniedError } from "~/domain/errors.js";
import { LoginExpiredError } from "~/domain/errors.js";
import { OAuthServerError } from "~/domain/errors.js";
import { BROWSER_LOGIN_TIMEOUT_SECONDS } from "~/domain/constants.js";
import type { AuthorizationServerMetadata } from "~/domain/AuthorizationServerMetadata.js";
import type { AuthorizationResponse } from "~/domain/AuthorizationResponse.js";
import type { Credentials } from "~/domain/Credentials.js";
import type { CtlError } from "~/domain/errors.js";

class BrowserLoginFlowImpl implements Abstraction.Interface {
    constructor(
        private loopback: LoopbackListener.Interface,
        private browser: BrowserOpener.Interface,
        private oauth: OAuthServerClient.Interface,
        private output: Output.Interface
    ) {}

    async run(
        metadata: AuthorizationServerMetadata,
        options: Abstraction.Options
    ): Promise<Result<Credentials, CtlError<any>>> {
        const verifier = CodeVerifier.generate();
        const state = OAuthState.generate();
        const session = await this.loopback.start();

        let response: AuthorizationResponse | null;
        try {
            const url = metadata.authorizationUrl({
                redirectUri: session.redirectUri,
                state: state.toString(),
                codeChallenge: verifier.challenge()
            });

            let opened = false;
            if (options.openBrowser) {
                opened = await this.browser.open(url);
            }
            let message = `Open this URL to log in to Webiny, then choose Allow: ${url}`;
            if (opened) {
                message = `Your browser was opened to log in to Webiny. Choose Allow there. If it didn't open, use: ${url}`;
            }
            this.output.notice(message, { event: "open_url", url, browserOpened: opened });

            response = await session.waitForResponse(BROWSER_LOGIN_TIMEOUT_SECONDS * 1000);
        } finally {
            await session.close();
        }

        if (!response) {
            return Result.fail(
                new LoginExpiredError(
                    `Nobody approved the login within ${BROWSER_LOGIN_TIMEOUT_SECONDS / 60} minutes. Run the login again.`
                )
            );
        }
        // A response for another login, or from another server, is never redeemed.
        if (!state.matches(response.state)) {
            return Result.fail(
                OAuthServerError.invalidResponse(
                    "The browser came back with a state that doesn't belong to this login. Run the login again."
                )
            );
        }
        if (!metadata.isIssuedHere(response.iss)) {
            return Result.fail(
                OAuthServerError.invalidResponse(
                    `The browser came back from ${response.iss}, not from ${metadata.issuer}. Run the login again.`
                )
            );
        }
        if (response.isDenied()) {
            return Result.fail(new LoginDeniedError());
        }
        if (response.error || !response.code) {
            return Result.fail(
                OAuthServerError.fromResponse(400, {
                    error: response.error ?? "invalid_response",
                    error_description:
                        response.errorDescription ?? "The browser came back without a code."
                })
            );
        }

        return this.oauth.exchangeCode({
            tokenEndpoint: metadata.tokenEndpoint,
            code: response.code,
            codeVerifier: verifier.toString(),
            redirectUri: session.redirectUri
        });
    }
}

export const BrowserLoginFlow = Abstraction.createImplementation({
    implementation: BrowserLoginFlowImpl,
    dependencies: [LoopbackListener, BrowserOpener, OAuthServerClient, Output]
});
