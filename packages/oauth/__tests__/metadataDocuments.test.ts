import { describe, expect, it } from "vitest";
import { Result } from "@webiny/feature/api";
import { ClientMetadataDocumentUrl } from "~/api/domain/ClientMetadataDocumentUrl.js";
import { METADATA_DOCUMENT_DEFAULT_MAX_AGE } from "~/api/domain/constants.js";
import { METADATA_DOCUMENT_MAX_MAX_AGE } from "~/api/domain/constants.js";
import { METADATA_DOCUMENT_MIN_MAX_AGE } from "~/api/domain/constants.js";
import { MetadataDocumentFetchError } from "~/api/domain/errors.js";
import { MetadataDocumentLifetime } from "~/api/domain/MetadataDocumentLifetime.js";
import { MetadataDocumentFetcher } from "~/api/features/clients/abstractions.js";
import { HttpsMetadataDocumentFetcher } from "~/api/features/clients/HttpsMetadataDocumentFetcher.js";
import { createOAuthTestHandler } from "./helpers/createOAuthTestHandler.js";
import { createOAuthClient } from "./helpers/oauthClient.js";

const CLIENT_ID = "https://claude.ai/oauth/claude-code-client-metadata";

const DOCUMENT = {
    client_id: CLIENT_ID,
    client_name: "Claude Code",
    client_uri: "https://claude.ai",
    redirect_uris: ["http://localhost/callback"],
    grant_types: ["authorization_code", "refresh_token"],
    token_endpoint_auth_method: "none"
};

// The internet, as far as the test API can see it: documents by URL, and how often each was fetched.
const createInternet = (documents: Record<string, unknown>) => {
    const fetches: string[] = [];
    const fetcher: MetadataDocumentFetcher.Interface = {
        fetch: async (url: ClientMetadataDocumentUrl) => {
            fetches.push(url.toString());
            const document = documents[url.toString()];
            if (document === undefined) {
                return Result.fail(
                    new MetadataDocumentFetchError(url.toString(), "it answered 404.")
                );
            }
            return Result.ok({
                document,
                lifetime: MetadataDocumentLifetime.fromCacheControl("max-age=300")
            });
        }
    };
    return { fetcher, fetches };
};

const setup = (documents: Record<string, unknown>, config = {}) => {
    const internet = createInternet(documents);
    const handler = createOAuthTestHandler({
        config,
        setup: container => {
            container.registerInstance(MetadataDocumentFetcher, internet.fetcher);
        }
    });
    const client = createOAuthClient(handler);

    const authorize = (overrides: Record<string, string> = {}) => {
        return client.authorize({
            client_id: CLIENT_ID,
            redirect_uri: "http://localhost:43210/callback",
            ...overrides
        });
    };
    return { handler, client, internet, authorize };
};

describe("Clients named by their metadata document", () => {
    it("fetches the document, shows the app on the consent screen and completes the login", async () => {
        const { handler, client, internet, authorize } = setup({ [CLIENT_ID]: DOCUMENT });

        const { response, pkce } = await authorize();
        expect(response.statusCode).toBe(302);
        const requestId = new URL(response.headers!.location).searchParams.get("request")!;

        const { body } = await client.graphql(
            /* GraphQL */ `
                query Get($id: ID!) {
                    oauth {
                        getAuthorizationRequest(id: $id) {
                            data {
                                clientId
                                clientName
                                clientRegistration
                                clientUri
                                redirectHost
                            }
                        }
                    }
                }
            `,
            { id: requestId }
        );
        expect(body.data.oauth.getAuthorizationRequest.data).toEqual({
            clientId: CLIENT_ID,
            clientName: "Claude Code",
            clientRegistration: "metadataDocument",
            clientUri: "https://claude.ai",
            redirectHost: "localhost:43210"
        });

        const decision = await client.approve(requestId);
        const code = new URL(decision.data.redirectUrl).searchParams.get("code")!;
        const tokens = await handler.postForm("/oauth/token", {
            grant_type: "authorization_code",
            client_id: CLIENT_ID,
            code,
            code_verifier: pkce.verifier,
            redirect_uri: "http://localhost:43210/callback"
        });
        expect(tokens.statusCode).toBe(200);

        // Fetched once, then reused for as long as its Cache-Control allows.
        expect(internet.fetches).toEqual([CLIENT_ID]);
    });

    it("refuses a document that names another client_id", async () => {
        const { authorize } = setup({
            [CLIENT_ID]: { ...DOCUMENT, client_id: "https://evil.example.com/client.json" }
        });

        const { response } = await authorize();

        expect(response.statusCode).toBe(400);
        expect(response.headers!.location).toBeUndefined();
        expect(response.body).toContain("not its own URL");
    });

    it("refuses a redirect the document doesn't list", async () => {
        const { authorize } = setup({ [CLIENT_ID]: DOCUMENT });

        const { response } = await authorize({
            redirect_uri: "https://evil.example.com/callback"
        });

        expect(response.statusCode).toBe(400);
        expect(response.headers!.location).toBeUndefined();
    });

    it("refuses a document that asks for a secret, which a public document can't keep", async () => {
        const { authorize } = setup({
            [CLIENT_ID]: { ...DOCUMENT, token_endpoint_auth_method: "client_secret_basic" }
        });

        const { response } = await authorize();

        expect(response.statusCode).toBe(400);
        expect(response.body).toContain("token_endpoint_auth_method");
    });

    it("refuses a document it can't fetch, and an invalid document URL", async () => {
        const { authorize } = setup({});

        const missing = await authorize();
        expect(missing.response.statusCode).toBe(400);
        expect(missing.response.body).toContain("answered 404");

        const invalid = await authorize({ client_id: "https://claude.ai/../client.json" });
        expect(invalid.response.statusCode).toBe(400);
        expect(invalid.response.body).toContain("valid client metadata document URL");
    });

    it("fetches a document once for requests that need it at the same time", async () => {
        const { internet, authorize } = setup({ [CLIENT_ID]: DOCUMENT });

        const responses = await Promise.all([authorize(), authorize(), authorize()]);
        for (const { response } of responses) {
            expect(response.statusCode).toBe(302);
        }
        expect(internet.fetches).toEqual([CLIENT_ID]);
    });

    it("keeps refusing a document it couldn't fetch for a while, without fetching it again", async () => {
        const { internet, authorize } = setup({});

        const first = await authorize();
        const again = await authorize();
        expect(first.response.statusCode).toBe(400);
        expect(again.response.statusCode).toBe(400);
        expect(again.response.body).toContain("answered 404");
        expect(internet.fetches).toEqual([CLIENT_ID]);
    });

    it("can be turned off, and then isn't advertised", async () => {
        const { handler, internet, authorize } = setup(
            { [CLIENT_ID]: DOCUMENT },
            { clients: { metadataDocuments: false } }
        );

        const { response } = await authorize();
        expect(response.statusCode).toBe(400);
        expect(internet.fetches).toEqual([]);

        const metadata = await handler.request({ path: "/.well-known/oauth-authorization-server" });
        expect(metadata.body.client_id_metadata_document_supported).toBe(false);
    });

    it("lets a document client log in through a device too, when the document allows it", async () => {
        const { handler } = setup({
            [CLIENT_ID]: {
                ...DOCUMENT,
                grant_types: ["urn:ietf:params:oauth:grant-type:device_code"],
                redirect_uris: []
            }
        });

        const started = await handler.postForm("/oauth/device_authorization", {
            client_id: CLIENT_ID
        });
        expect(started.statusCode).toBe(200);
        expect(started.body.user_code).toMatch(/^[A-Z]{4}-[A-Z]{4}$/);
    });
});

describe("How long a metadata document is reused", () => {
    it("follows its Cache-Control, within a minimum and a day", () => {
        const seconds = (header: string | undefined) => {
            return MetadataDocumentLifetime.fromCacheControl(header).seconds;
        };

        expect(seconds("public, max-age=600")).toBe(600);
        expect(seconds(undefined)).toBe(METADATA_DOCUMENT_DEFAULT_MAX_AGE);
        expect(seconds("public")).toBe(METADATA_DOCUMENT_DEFAULT_MAX_AGE);
        expect(seconds("max-age=999999")).toBe(METADATA_DOCUMENT_MAX_MAX_AGE);
        expect(seconds("max-age=0")).toBe(METADATA_DOCUMENT_MIN_MAX_AGE);
        expect(seconds("no-store")).toBe(METADATA_DOCUMENT_MIN_MAX_AGE);
        expect(seconds("No-Cache, max-age=600")).toBe(METADATA_DOCUMENT_MIN_MAX_AGE);
        expect(MetadataDocumentLifetime.afterFailure().seconds).toBe(METADATA_DOCUMENT_MIN_MAX_AGE);
        expect(MetadataDocumentLifetime.fromCacheControl("max-age=60").expiresAt(1000)).toBe(61000);
    });
});

describe("Fetching a metadata document", () => {
    const fetcher =
        new (HttpsMetadataDocumentFetcher as any)() as MetadataDocumentFetcher.Interface;

    it("never connects to a private, loopback or link-local address", async () => {
        for (const href of [
            "https://localhost/client.json",
            "https://127.0.0.1/client.json",
            "https://169.254.169.254/latest/meta-data",
            "https://10.0.0.1/client.json",
            "https://[::1]/client.json",
            "https://[::ffff:7f00:1]/client.json"
        ]) {
            const url = ClientMetadataDocumentUrl.parse(href);
            expect(url.isOk(), href).toBe(true);

            const fetched = await fetcher.fetch(url.value);
            expect(fetched.isFail(), href).toBe(true);
            expect(fetched.error.message, href).toContain("private, loopback or link-local");
        }
    });
});
