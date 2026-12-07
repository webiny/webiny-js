import { Result } from "@webiny/feature/api";
import { AUTHORIZATION_CODE_GRANT } from "./constants.js";
import { DEVICE_CODE_GRANT } from "./constants.js";
import { REFRESH_TOKEN_GRANT } from "./constants.js";
import { OAuthProtocolError } from "./OAuthProtocolError.js";
import { RedirectUri } from "./RedirectUri.js";
import type { ClientAuthMethod } from "./types.js";

export interface ClientMetadataDefaults {
    // RFC 7591 §2 says `client_secret_basic`; a metadata document's client has no secret: `none`.
    tokenEndpointAuthMethod: ClientAuthMethod;
}

/**
 * What a client says about itself (RFC 7591 §2), from a registration request or its metadata
 * document, checked: the grants Webiny supports, redirect URIs it may send codes to, an auth method
 * it can check, and a name and links fit to show on the consent screen.
 */
export class ClientMetadata {
    static readonly GRANT_TYPES = [
        AUTHORIZATION_CODE_GRANT,
        REFRESH_TOKEN_GRANT,
        DEVICE_CODE_GRANT
    ];
    static readonly AUTH_METHODS: ClientAuthMethod[] = [
        "none",
        "client_secret_post",
        "client_secret_basic"
    ];
    private static readonly MAX_NAME_LENGTH = 100;
    private static readonly MAX_REDIRECT_URIS = 10;
    private static readonly MAX_URL_LENGTH = 2000;
    // Control characters and the Unicode direction overrides a name could hide its real text with.
    private static readonly HIDDEN_CHARACTERS = /[\u0000-\u001f\u007f-\u009f‪-‮⁦-⁩]/g;

    private constructor(
        public readonly name: string,
        public readonly redirectUris: RedirectUri[],
        public readonly grantTypes: string[],
        public readonly tokenEndpointAuthMethod: ClientAuthMethod,
        public readonly logoUri: string | null,
        public readonly clientUri: string | null
    ) {}

    static parse(
        raw: unknown,
        defaults: ClientMetadataDefaults
    ): Result<ClientMetadata, OAuthProtocolError> {
        if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
            return Result.fail(
                OAuthProtocolError.invalidClientMetadata(
                    "The client metadata must be a JSON object."
                )
            );
        }
        const metadata = raw as Record<string, unknown>;

        const grantTypes = ClientMetadata.parseGrantTypes(metadata.grant_types);
        if (grantTypes.isFail()) {
            return Result.fail(grantTypes.error);
        }

        const responseTypes = metadata.response_types;
        if (responseTypes !== undefined) {
            const onlyCode =
                Array.isArray(responseTypes) && responseTypes.every(type => type === "code");
            if (!onlyCode) {
                return Result.fail(
                    OAuthProtocolError.invalidClientMetadata('The only response type is "code".')
                );
            }
        }

        const redirectUris = ClientMetadata.parseRedirectUris(metadata.redirect_uris);
        if (redirectUris.isFail()) {
            return Result.fail(redirectUris.error);
        }
        if (
            grantTypes.value.includes(AUTHORIZATION_CODE_GRANT) &&
            redirectUris.value.length === 0
        ) {
            return Result.fail(
                OAuthProtocolError.invalidRedirectUri(
                    "A client that uses the authorization code grant must register redirect_uris."
                )
            );
        }

        const authMethod = metadata.token_endpoint_auth_method ?? defaults.tokenEndpointAuthMethod;
        const knownMethod = ClientMetadata.AUTH_METHODS.find(method => method === authMethod);
        if (!knownMethod) {
            return Result.fail(
                OAuthProtocolError.invalidClientMetadata(
                    `Unsupported token_endpoint_auth_method "${String(authMethod)}". Use one of: ${ClientMetadata.AUTH_METHODS.join(", ")}.`
                )
            );
        }

        const logoUri = ClientMetadata.parseLink(metadata.logo_uri, "logo_uri");
        if (logoUri.isFail()) {
            return Result.fail(logoUri.error);
        }
        const clientUri = ClientMetadata.parseLink(metadata.client_uri, "client_uri");
        if (clientUri.isFail()) {
            return Result.fail(clientUri.error);
        }

        const name = ClientMetadata.parseName(metadata.client_name, redirectUris.value);
        if (name.isFail()) {
            return Result.fail(name.error);
        }

        return Result.ok(
            new ClientMetadata(
                name.value,
                redirectUris.value,
                grantTypes.value,
                knownMethod,
                logoUri.value,
                clientUri.value
            )
        );
    }

    /**
     * A client that authenticates at the token endpoint with any method but `none` is confidential:
     * it has a secret. A public one proves itself with PKCE.
     */
    static isConfidentialMethod(method: ClientAuthMethod): boolean {
        return method !== "none";
    }

    isConfidential(): boolean {
        return ClientMetadata.isConfidentialMethod(this.tokenEndpointAuthMethod);
    }

    /*
     * Supported grants only. A client that can get a code or a device login also gets refresh
     * tokens, whether or not it asked: without them, it would send its user through consent again
     * every time an access token expires. RFC 7591 §3.2.1 lets the server say so in its response.
     */
    private static parseGrantTypes(raw: unknown): Result<string[], OAuthProtocolError> {
        if (raw === undefined) {
            return Result.ok([AUTHORIZATION_CODE_GRANT, REFRESH_TOKEN_GRANT]);
        }
        if (!Array.isArray(raw) || raw.length === 0) {
            return Result.fail(
                OAuthProtocolError.invalidClientMetadata("grant_types must be a list of grants.")
            );
        }

        const unsupported = raw.filter(type => !ClientMetadata.GRANT_TYPES.includes(type));
        if (unsupported.length > 0) {
            return Result.fail(
                OAuthProtocolError.invalidClientMetadata(
                    `Unsupported grant type "${String(unsupported[0])}". Use any of: ${ClientMetadata.GRANT_TYPES.join(", ")}.`
                )
            );
        }

        const getsTokens =
            raw.includes(AUTHORIZATION_CODE_GRANT) || raw.includes(DEVICE_CODE_GRANT);
        if (!getsTokens) {
            return Result.fail(
                OAuthProtocolError.invalidClientMetadata(
                    "A client needs the authorization code or device code grant to get a refresh token."
                )
            );
        }

        const grantTypes = ClientMetadata.GRANT_TYPES.filter(type => {
            return type === REFRESH_TOKEN_GRANT || raw.includes(type);
        });
        return Result.ok(grantTypes);
    }

    private static parseRedirectUris(raw: unknown): Result<RedirectUri[], OAuthProtocolError> {
        if (raw === undefined) {
            return Result.ok([]);
        }
        if (!Array.isArray(raw)) {
            return Result.fail(
                OAuthProtocolError.invalidRedirectUri("redirect_uris must be a list of URLs.")
            );
        }
        if (raw.length > ClientMetadata.MAX_REDIRECT_URIS) {
            return Result.fail(
                OAuthProtocolError.invalidRedirectUri(
                    `A client may register at most ${ClientMetadata.MAX_REDIRECT_URIS} redirect URIs.`
                )
            );
        }

        const uris: RedirectUri[] = [];
        for (const value of raw) {
            const uri = RedirectUri.parse(value);
            if (uri.isFail()) {
                return Result.fail(uri.error);
            }
            uris.push(uri.value);
        }
        return Result.ok(uris);
    }

    // A link the consent screen may show or load: `https` only.
    private static parseLink(
        raw: unknown,
        field: string
    ): Result<string | null, OAuthProtocolError> {
        if (raw === undefined || raw === null || raw === "") {
            return Result.ok(null);
        }

        const url = typeof raw === "string" ? URL.parse(raw) : null;
        const valid =
            typeof raw === "string" &&
            raw.length <= ClientMetadata.MAX_URL_LENGTH &&
            url?.protocol === "https:" &&
            !url.username &&
            !url.password;
        if (!valid) {
            return Result.fail(
                OAuthProtocolError.invalidClientMetadata(`${field} must be an https URL.`)
            );
        }
        return Result.ok(raw);
    }

    // Without a name, the consent screen names the client by where it sends the browser.
    private static parseName(
        raw: unknown,
        redirectUris: RedirectUri[]
    ): Result<string, OAuthProtocolError> {
        if (raw !== undefined && typeof raw !== "string") {
            return Result.fail(
                OAuthProtocolError.invalidClientMetadata("client_name must be a string.")
            );
        }

        const name = (raw ?? "").replace(ClientMetadata.HIDDEN_CHARACTERS, "").trim();
        if (name.length > ClientMetadata.MAX_NAME_LENGTH) {
            return Result.fail(
                OAuthProtocolError.invalidClientMetadata(
                    `client_name is longer than ${ClientMetadata.MAX_NAME_LENGTH} characters.`
                )
            );
        }
        if (name) {
            return Result.ok(name);
        }

        const [first] = redirectUris;
        if (first) {
            return Result.ok(first.hostname());
        }
        return Result.ok("Unnamed app");
    }
}
