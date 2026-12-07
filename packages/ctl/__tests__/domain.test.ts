import { describe, expect, it } from "vitest";
import { ApiUrl } from "~/domain/ApiUrl.js";
import { AuthorizationServerMetadata } from "~/domain/AuthorizationServerMetadata.js";
import { CodeVerifier } from "~/domain/CodeVerifier.js";
import { Credentials } from "~/domain/Credentials.js";
import { DeviceAuthorization } from "~/domain/DeviceAuthorization.js";
import { DEFAULT_DEVICE_POLL_INTERVAL } from "~/domain/constants.js";
import { LoginInstruction } from "~/domain/LoginInstruction.js";
import { OAuthState } from "~/domain/OAuthState.js";
import { ProfileName } from "~/domain/ProfileName.js";

function apiUrl(input: string): ApiUrl {
    return ApiUrl.parse(input).value;
}

describe("ApiUrl", () => {
    it("drops a trailing slash and a pasted /graphql", () => {
        expect(apiUrl("https://d1.cloudfront.net/").toString()).toBe("https://d1.cloudfront.net");
        expect(apiUrl("https://d1.cloudfront.net/graphql").toString()).toBe(
            "https://d1.cloudfront.net"
        );
        expect(apiUrl("https://example.com/api/graphql?x=1").toString()).toBe(
            "https://example.com/api"
        );
    });

    it("refuses what isn't an http(s) URL", () => {
        expect(ApiUrl.parse("example.com").isFail()).toBe(true);
        expect(ApiUrl.parse("ftp://example.com").isFail()).toBe(true);
    });

    it("looks for the metadata at the RFC 8414 inserted path first", () => {
        expect(apiUrl("https://example.com/api").metadataUrls()).toEqual([
            "https://example.com/.well-known/oauth-authorization-server/api",
            "https://example.com/api/.well-known/oauth-authorization-server"
        ]);
        expect(apiUrl("https://d1.cloudfront.net").metadataUrls()).toEqual([
            "https://d1.cloudfront.net/.well-known/oauth-authorization-server"
        ]);
    });
});

describe("AuthorizationServerMetadata", () => {
    const metadata = {
        issuer: "https://example.com/api",
        authorization_endpoint: "https://example.com/api/oauth/authorize",
        token_endpoint: "https://example.com/api/oauth/token",
        code_challenge_methods_supported: ["S256"],
        scopes_supported: ["webiny"]
    };

    it("accepts only a Webiny server with S256 PKCE", () => {
        expect(AuthorizationServerMetadata.parse(metadata)).not.toBeNull();
        expect(
            AuthorizationServerMetadata.parse({ ...metadata, scopes_supported: ["openid"] })
        ).toBeNull();
        expect(
            AuthorizationServerMetadata.parse({
                ...metadata,
                code_challenge_methods_supported: ["plain"]
            })
        ).toBeNull();
        expect(AuthorizationServerMetadata.parse("<html>")).toBeNull();
    });

    it("counts only for the URL its issuer names", () => {
        const parsed = AuthorizationServerMetadata.parse(metadata)!;
        expect(parsed.isFor(apiUrl("https://example.com/api/"))).toBe(true);
        expect(parsed.isFor(apiUrl("https://example.com"))).toBe(false);
    });

    it("accepts an authorization response only from its own issuer", () => {
        const parsed = AuthorizationServerMetadata.parse(metadata)!;
        expect(parsed.isIssuedHere("https://example.com/api")).toBe(true);
        expect(parsed.isIssuedHere(null)).toBe(true);
        expect(parsed.isIssuedHere("https://evil.example")).toBe(false);
    });
});

describe("CodeVerifier", () => {
    it("derives the RFC 7636 S256 challenge", () => {
        // RFC 7636 appendix B is for a fixed verifier; check the shape and that it's deterministic.
        const verifier = CodeVerifier.generate();
        expect(verifier.toString()).toMatch(/^[A-Za-z0-9_-]{43}$/);
        expect(verifier.challenge()).toMatch(/^[A-Za-z0-9_-]{43}$/);
        expect(verifier.challenge()).toBe(verifier.challenge());
    });
});

describe("OAuthState", () => {
    it("matches only its own value", () => {
        const state = OAuthState.generate();
        expect(state.matches(state.toString())).toBe(true);
        expect(state.matches("other")).toBe(false);
        expect(state.matches(null)).toBe(false);
    });
});

describe("Credentials", () => {
    it("needs a refresh a minute before the access token expires", () => {
        const now = 1_000_000;
        const credentials = Credentials.fromTokenResponse(
            {
                access_token: "a",
                token_type: "Bearer",
                expires_in: 120,
                refresh_token: "r",
                tenant: "root"
            },
            now
        ).value;
        expect(credentials.needsRefresh(now + 59_000)).toBe(false);
        expect(credentials.needsRefresh(now + 61_000)).toBe(true);
        expect(Credentials.fromStored(credentials.serialize())?.refreshToken).toBe("r");
    });

    it("refuses a token response without a tenant or a refresh token", () => {
        const result = Credentials.fromTokenResponse(
            { access_token: "a", token_type: "Bearer", expires_in: 60 },
            0
        );
        expect(result.isFail()).toBe(true);
    });
});

describe("DeviceAuthorization", () => {
    const response = (interval?: number) => ({
        device_code: "device-code",
        user_code: "ABCD-EFGH",
        verification_uri: "https://admin.example.com/device",
        expires_in: 600,
        interval
    });

    it("polls at the interval the server asks for", () => {
        expect(DeviceAuthorization.fromResponse(response(7), 0).value.intervalMs).toBe(7000);
    });

    it("never polls faster than the default when the interval is missing or 0", () => {
        const fallback = DEFAULT_DEVICE_POLL_INTERVAL * 1000;
        expect(DeviceAuthorization.fromResponse(response(), 0).value.intervalMs).toBe(fallback);
        expect(DeviceAuthorization.fromResponse(response(0), 0).value.intervalMs).toBe(fallback);
    });
});

describe("ProfileName and LoginInstruction", () => {
    it("derives a name from the API URL and tenant", () => {
        expect(ProfileName.derive(apiUrl("https://d1.cloudfront.net"), "root").toString()).toBe(
            "d1.cloudfront.net"
        );
        expect(ProfileName.derive(apiUrl("http://localhost:3000/api"), "acme").toString()).toBe(
            "localhost-3000-api@acme"
        );
    });

    it("derives a valid, stable name when the URL and tenant are too long for one", () => {
        const url = apiUrl(`https://${"a".repeat(60)}.example.com/${"b".repeat(80)}/api`);
        const derived = ProfileName.derive(url, "c".repeat(40));
        const name = derived.toString();

        expect(name.length).toBeLessThanOrEqual(128);
        expect(name).toMatch(/-[0-9a-f]{12}$/);
        expect(ProfileName.parse(name).isOk()).toBe(true);
        expect(ProfileName.derive(url, "c".repeat(40)).equals(derived)).toBe(true);
        expect(ProfileName.derive(url, "d".repeat(40)).equals(derived)).toBe(false);
    });

    it("refuses names that can't be a keychain account or a file name", () => {
        expect(ProfileName.parse("../etc").isFail()).toBe(true);
        expect(ProfileName.parse("staging").isOk()).toBe(true);
    });

    it("adds --profile only when the profile has a name of its own", () => {
        const url = apiUrl("https://d1.cloudfront.net");
        const derived = ProfileName.derive(url, "root");
        const custom = ProfileName.parse("staging").value;
        expect(LoginInstruction.forProfile(derived, url, "root").toString()).toBe(
            "webinyctl login https://d1.cloudfront.net"
        );
        expect(LoginInstruction.forProfile(custom, url, "root").toString()).toBe(
            "webinyctl login https://d1.cloudfront.net --profile staging"
        );
    });
});
