import { Result } from "@webiny/feature/api";
import type { ClientCredentials } from "./ClientCredentials.js";
import { ClientMetadata } from "./ClientMetadata.js";
import type { ClientMetadataDocumentUrl } from "./ClientMetadataDocumentUrl.js";
import { Expiry } from "./Expiry.js";
import { OAuthProtocolError } from "./OAuthProtocolError.js";
import { OpaqueToken } from "./OpaqueToken.js";
import { RedirectUri } from "./RedirectUri.js";
import type { ClientAuthMethod } from "./types.js";
import type { ClientRegistration } from "./types.js";
import type { OAuthClientDto } from "./types.js";
import type { StoredOAuthClientDto } from "./types.js";

export interface RegisterOAuthClientParams {
    id: string;
    metadata: ClientMetadata;
    now: number;
    // Seconds the registration lasts unless a user approves the client in that time.
    lifetime: number;
}

export interface RegisteredOAuthClient {
    client: OAuthClient;
    // A confidential client's new secret, to hand it once; Webiny keeps only its hash. `null` for a
    // public client.
    secret: OpaqueToken | null;
}

/** A client Webiny issues tokens to. */
export class OAuthClient {
    private constructor(private readonly dto: OAuthClientDto) {}

    /**
     * A client that registered itself (RFC 7591). A confidential one gets a new secret. Anyone may
     * register, so the registration lapses after `lifetime` unless a user approves the client first.
     */
    static register(params: RegisterOAuthClientParams): RegisteredOAuthClient {
        let secret: OpaqueToken | null = null;
        if (params.metadata.isConfidential()) {
            secret = OpaqueToken.generate();
        }
        const client = OAuthClient.fromMetadata(params.id, "dynamic", params.metadata, {
            secretHash: secret?.hash() ?? null,
            now: params.now,
            expiresAt: params.now + params.lifetime * 1000
        });
        return { client, secret };
    }

    /**
     * A client whose `client_id` is the URL of the metadata document it published. The document must
     * name that same URL as its `client_id`, and its client is public: Webiny can't check a key it
     * would sign with, and a secret in a public document is no secret.
     */
    static fromMetadataDocument(
        url: ClientMetadataDocumentUrl,
        document: unknown
    ): Result<OAuthClient, OAuthProtocolError> {
        const clientId = url.toString();
        let named: unknown;
        if (document && typeof document === "object" && "client_id" in document) {
            named = document.client_id;
        }
        if (named !== clientId) {
            return Result.fail(
                OAuthProtocolError.invalidClientMetadata(
                    `The metadata document at ${clientId} names the client_id "${String(named)}", not its own URL.`
                )
            );
        }

        const metadata = ClientMetadata.parse(document, { tokenEndpointAuthMethod: "none" });
        if (metadata.isFail()) {
            return Result.fail(metadata.error);
        }
        if (metadata.value.isConfidential()) {
            return Result.fail(
                OAuthProtocolError.invalidClientMetadata(
                    `The metadata document at ${clientId} must use token_endpoint_auth_method "none".`
                )
            );
        }

        const client = OAuthClient.fromMetadata(clientId, "metadataDocument", metadata.value, {
            secretHash: null,
            now: Date.now(),
            expiresAt: null
        });
        return Result.ok(client);
    }

    /** A client as storage holds it; a missing value is an empty list or `null`. */
    static fromStored(stored: StoredOAuthClientDto): OAuthClient {
        return new OAuthClient({
            ...stored,
            redirectUris: stored.redirectUris ?? [],
            grantTypes: stored.grantTypes ?? [],
            secretHash: stored.secretHash ?? null,
            logoUri: stored.logoUri ?? null,
            clientUri: stored.clientUri ?? null,
            expiresAt: stored.expiresAt ?? null
        });
    }

    private static fromMetadata(
        id: string,
        registration: ClientRegistration,
        metadata: ClientMetadata,
        params: { secretHash: string | null; now: number; expiresAt: number | null }
    ): OAuthClient {
        return new OAuthClient({
            id,
            name: metadata.name,
            registration,
            redirectUris: metadata.redirectUris.map(uri => uri.toString()),
            grantTypes: [...metadata.grantTypes],
            tokenEndpointAuthMethod: metadata.tokenEndpointAuthMethod,
            secretHash: params.secretHash,
            logoUri: metadata.logoUri,
            clientUri: metadata.clientUri,
            createdAt: params.now,
            expiresAt: params.expiresAt
        });
    }

    get id(): string {
        return this.dto.id;
    }

    get name(): string {
        return this.dto.name;
    }

    get registration(): ClientRegistration {
        return this.dto.registration;
    }

    get redirectUris(): string[] {
        return [...this.dto.redirectUris];
    }

    get grantTypes(): string[] {
        return [...this.dto.grantTypes];
    }

    get tokenEndpointAuthMethod(): ClientAuthMethod {
        return this.dto.tokenEndpointAuthMethod;
    }

    get logoUri(): string | null {
        return this.dto.logoUri;
    }

    get clientUri(): string | null {
        return this.dto.clientUri;
    }

    get createdAt(): number {
        return this.dto.createdAt;
    }

    get expiresAt(): number | null {
        return this.dto.expiresAt;
    }

    /** Whether the registration lapsed at `now` (ms) without a user approving the client. */
    hasExpired(now: number): boolean {
        return Expiry.at(this.dto.expiresAt).hasPassed(now);
    }

    /** Whether the client registered itself and no user has approved it yet. */
    awaitsApproval(): boolean {
        return this.dto.registration === "dynamic" && this.dto.expiresAt !== null;
    }

    /** The client once a user approved it: its registration no longer lapses. */
    approved(): OAuthClient {
        return new OAuthClient({ ...this.toDto(), expiresAt: null });
    }

    /** A confidential client has a secret and must present it; a public one proves itself with PKCE. */
    isConfidential(): boolean {
        return ClientMetadata.isConfidentialMethod(this.dto.tokenEndpointAuthMethod);
    }

    allowsGrant(grantType: string): boolean {
        return this.dto.grantTypes.includes(grantType);
    }

    /** Whether the client registered `uri` as a redirect (a loopback one on any port). */
    allowsRedirect(uri: string): boolean {
        const candidate = RedirectUri.from(uri);
        return this.dto.redirectUris.some(registered => {
            return candidate.matches(RedirectUri.from(registered));
        });
    }

    /**
     * Checks what the client presented (RFC 6749 §2.3). A confidential client must send its secret,
     * either way it may; a public one must not send one, since it has none to send.
     */
    authenticate(credentials: ClientCredentials): Result<void, OAuthProtocolError> {
        if (!this.isConfidential()) {
            if (credentials.secret !== null) {
                return Result.fail(
                    OAuthProtocolError.invalidClient(
                        `The client "${this.dto.id}" is public and has no secret. Send only its client_id.`
                    )
                );
            }
            return Result.ok();
        }

        // A confidential client whose secret wasn't kept can't prove itself: never let it in on its
        // client_id alone.
        if (!this.dto.secretHash) {
            return Result.fail(
                OAuthProtocolError.invalidClient(
                    `The client "${this.dto.id}" has no secret on record. Register it again.`
                )
            );
        }
        if (credentials.secret === null) {
            return Result.fail(
                OAuthProtocolError.invalidClient(
                    `The client "${this.dto.id}" must authenticate with its client secret.`
                )
            );
        }
        if (!OpaqueToken.from(credentials.secret).matchesHash(this.dto.secretHash)) {
            return Result.fail(OAuthProtocolError.invalidClient("The client secret is wrong."));
        }
        return Result.ok();
    }

    toDto(): OAuthClientDto {
        return { ...this.dto, redirectUris: [...this.dto.redirectUris] };
    }
}
