import { createHash } from "node:crypto";
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import type { IncomingMessage } from "node:http";
import type { Server } from "node:http";
import type { ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";

interface Grant {
    id: string;
    tenant: string;
    revoked: boolean;
}

interface RefreshToken {
    grantId: string;
    rotated: boolean;
}

export interface FakeWebinyServerOptions {
    // Seconds; below the CLI's 60 s refresh margin, so every use refreshes.
    accessTokenLifetime?: number;
    // Seconds, for tokens issued by a refresh. Defaults to `accessTokenLifetime`.
    refreshedTokenLifetime?: number;
    tenant?: string;
    // What the person chooses on the consent screen and the Device page.
    decision?: "allow" | "deny";
    // How many polls answer `authorization_pending` before the device login is approved.
    pendingPolls?: number;
}

function sendJson(response: ServerResponse, status: number, body: unknown): void {
    response.writeHead(status, { "content-type": "application/json" });
    response.end(JSON.stringify(body));
}

async function readBody(request: IncomingMessage): Promise<string> {
    const chunks: Buffer[] = [];
    for await (const chunk of request) {
        chunks.push(chunk as Buffer);
    }
    return Buffer.concat(chunks).toString("utf8");
}

function token(): string {
    return randomBytes(16).toString("hex");
}

/**
 * A stand-in for a Webiny API under `/api`, with the behaviour of its OAuth endpoints that the CLI
 * relies on: metadata at the RFC 8414 inserted path (and at the root, as the standalone dev proxy
 * also answers there), PKCE, refresh rotation with reuse detection, the device grant, revocation,
 * and `oauth.getCurrentSession` checking the token and `x-tenant`.
 */
export class FakeWebinyServer {
    readonly grants = new Map<string, Grant>();
    readonly refreshTokens = new Map<string, RefreshToken>();
    readonly accessTokens = new Map<string, { grantId: string; expiresAt: number }>();
    readonly revocations: string[] = [];
    refreshCount = 0;
    reusedRefreshTokens = 0;

    private codes = new Map<string, { challenge: string; redirectUri: string; tenant: string }>();
    private devices = new Map<string, { polls: number; userCode: string }>();
    private server: Server;
    private options: Required<FakeWebinyServerOptions>;

    constructor(options: FakeWebinyServerOptions = {}) {
        this.options = {
            accessTokenLifetime: 3600,
            tenant: "root",
            decision: "allow",
            pendingPolls: 1,
            refreshedTokenLifetime: options.accessTokenLifetime ?? 3600,
            ...options
        };
        this.server = createServer((request, response) => {
            this.handle(request, response).catch(error => {
                sendJson(response, 500, {
                    error: "server_error",
                    error_description: String(error)
                });
            });
        });
    }

    async start(): Promise<void> {
        await new Promise<void>(resolve => this.server.listen(0, "127.0.0.1", () => resolve()));
    }

    async stop(): Promise<void> {
        this.server.closeAllConnections();
        await new Promise<void>(resolve => this.server.close(() => resolve()));
    }

    get origin(): string {
        const address = this.server.address() as AddressInfo;
        return `http://127.0.0.1:${address.port}`;
    }

    get apiUrl(): string {
        return `${this.origin}/api`;
    }

    set decision(value: "allow" | "deny") {
        this.options.decision = value;
    }

    revokeAllGrants(): void {
        for (const grant of this.grants.values()) {
            grant.revoked = true;
        }
    }

    activeGrants(): Grant[] {
        return [...this.grants.values()].filter(grant => !grant.revoked);
    }

    private metadata() {
        const api = this.apiUrl;
        return {
            issuer: api,
            authorization_endpoint: `${api}/oauth/authorize`,
            token_endpoint: `${api}/oauth/token`,
            device_authorization_endpoint: `${api}/oauth/device_authorization`,
            revocation_endpoint: `${api}/oauth/revoke`,
            response_types_supported: ["code"],
            grant_types_supported: [
                "authorization_code",
                "refresh_token",
                "urn:ietf:params:oauth:grant-type:device_code"
            ],
            code_challenge_methods_supported: ["S256"],
            scopes_supported: ["webiny"]
        };
    }

    private async handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
        const url = new URL(request.url ?? "/", this.origin);
        const path = url.pathname;

        if (
            path === "/.well-known/oauth-authorization-server/api" ||
            path === "/.well-known/oauth-authorization-server"
        ) {
            return sendJson(response, 200, this.metadata());
        }
        if (path === "/api/oauth/authorize") {
            return this.authorize(url, response);
        }

        const body = new URLSearchParams(await readBody(request));
        switch (path) {
            case "/api/oauth/token":
                return this.token(body, response);
            case "/api/oauth/device_authorization":
                return this.deviceAuthorization(response);
            case "/api/oauth/revoke":
                return this.revoke(body, response);
            case "/api/graphql":
                return this.graphql(request, response);
            default:
                return sendJson(response, 404, { message: "Not found." });
        }
    }

    // Admin's consent screen, already answered.
    private authorize(url: URL, response: ServerResponse) {
        const redirectUri = url.searchParams.get("redirect_uri") ?? "";
        const target = new URL(redirectUri);
        target.searchParams.set("state", url.searchParams.get("state") ?? "");
        target.searchParams.set("iss", this.apiUrl);
        if (this.options.decision === "deny") {
            target.searchParams.set("error", "access_denied");
        } else {
            const code = token();
            this.codes.set(code, {
                challenge: url.searchParams.get("code_challenge") ?? "",
                redirectUri,
                tenant: this.options.tenant
            });
            target.searchParams.set("code", code);
        }
        response.writeHead(302, { location: target.toString() });
        response.end();
    }

    private token(body: URLSearchParams, response: ServerResponse) {
        const grantType = body.get("grant_type");
        if (body.get("client_id") !== "webinyctl") {
            return sendJson(response, 401, { error: "invalid_client" });
        }

        if (grantType === "authorization_code") {
            const code = this.codes.get(body.get("code") ?? "");
            this.codes.delete(body.get("code") ?? "");
            const verifier = body.get("code_verifier") ?? "";
            const challenge = createHash("sha256").update(verifier).digest("base64url");
            if (
                !code ||
                code.challenge !== challenge ||
                code.redirectUri !== body.get("redirect_uri")
            ) {
                return sendJson(response, 400, { error: "invalid_grant" });
            }
            return this.issue(this.createGrant(code.tenant), response);
        }

        if (grantType === "refresh_token") {
            this.refreshCount++;
            const presented = this.refreshTokens.get(body.get("refresh_token") ?? "");
            if (!presented) {
                return sendJson(response, 400, { error: "invalid_grant" });
            }
            const grant = this.grants.get(presented.grantId);
            if (presented.rotated) {
                // Reuse detection: the whole grant goes.
                this.reusedRefreshTokens++;
                if (grant) {
                    grant.revoked = true;
                }
                return sendJson(response, 400, { error: "invalid_grant" });
            }
            if (!grant || grant.revoked) {
                return sendJson(response, 400, { error: "invalid_grant" });
            }
            presented.rotated = true;
            return this.issue(grant, response, this.options.refreshedTokenLifetime);
        }

        if (grantType === "urn:ietf:params:oauth:grant-type:device_code") {
            const device = this.devices.get(body.get("device_code") ?? "");
            if (!device) {
                return sendJson(response, 400, { error: "expired_token" });
            }
            device.polls++;
            if (device.polls <= this.options.pendingPolls) {
                return sendJson(response, 400, { error: "authorization_pending" });
            }
            this.devices.delete(body.get("device_code") ?? "");
            if (this.options.decision === "deny") {
                return sendJson(response, 400, { error: "access_denied" });
            }
            return this.issue(this.createGrant(this.options.tenant), response);
        }

        return sendJson(response, 400, { error: "unsupported_grant_type" });
    }

    private deviceAuthorization(response: ServerResponse) {
        const deviceCode = token();
        const userCode = "BCDF-GHJK";
        this.devices.set(deviceCode, { polls: 0, userCode });
        sendJson(response, 200, {
            device_code: deviceCode,
            user_code: userCode,
            verification_uri: `${this.origin}/device`,
            verification_uri_complete: `${this.origin}/device?user_code=${userCode}`,
            expires_in: 600,
            interval: 5
        });
    }

    private revoke(body: URLSearchParams, response: ServerResponse) {
        const presented = body.get("token") ?? "";
        this.revocations.push(presented);
        const record = this.refreshTokens.get(presented);
        const grant = record ? this.grants.get(record.grantId) : undefined;
        if (grant) {
            grant.revoked = true;
        }
        response.writeHead(200);
        response.end();
    }

    private graphql(request: IncomingMessage, response: ServerResponse) {
        const authorization = request.headers.authorization ?? "";
        const access = this.accessTokens.get(authorization.replace(/^Bearer /, ""));
        const grant = access ? this.grants.get(access.grantId) : undefined;
        if (!access || !grant || grant.revoked || access.expiresAt < Date.now()) {
            return sendJson(response, 401, { message: "Not authorized." });
        }
        if (request.headers["x-tenant"] !== grant.tenant) {
            return sendJson(response, 401, { message: "Wrong tenant." });
        }
        sendJson(response, 200, {
            data: {
                oauth: {
                    getCurrentSession: {
                        data: {
                            identity: {
                                id: "user-1",
                                displayName: "Ada Admin",
                                email: "ada@example.com"
                            },
                            tenant: {
                                id: grant.tenant,
                                name: grant.tenant === "root" ? "Root" : grant.tenant
                            },
                            client: { id: "webinyctl", name: "webinyctl" },
                            grant: {
                                id: grant.id,
                                createdAt: "2026-12-01T00:00:00.000Z",
                                expiresAt: "2099-12-08T00:00:00.000Z"
                            }
                        },
                        error: null
                    }
                }
            }
        });
    }

    private createGrant(tenant: string): Grant {
        const grant = { id: token(), tenant, revoked: false };
        this.grants.set(grant.id, grant);
        return grant;
    }

    private issue(
        grant: Grant,
        response: ServerResponse,
        lifetime = this.options.accessTokenLifetime
    ) {
        const accessToken = token();
        const refreshToken = token();
        this.accessTokens.set(accessToken, {
            grantId: grant.id,
            expiresAt: Date.now() + lifetime * 1000
        });
        this.refreshTokens.set(refreshToken, { grantId: grant.id, rotated: false });
        sendJson(response, 200, {
            access_token: accessToken,
            token_type: "Bearer",
            expires_in: lifetime,
            refresh_token: refreshToken,
            scope: "webiny",
            tenant: grant.tenant
        });
    }
}
