import { describe, expect, it } from "vitest";
import { RedirectUri } from "~/api/domain/RedirectUri.js";
import { BuiltInOAuthClients } from "~/api/features/clients/BuiltInOAuthClients.js";
import { OAuthClients } from "~/api/features/clients/abstractions.js";
import { createOAuthTestHandler } from "./helpers/createOAuthTestHandler.js";

describe("OAuth clients", () => {
    it("knows webinyctl as a public client with the code, refresh and device grants", async () => {
        const handler = createOAuthTestHandler();
        const container = await handler.getRootContainer();
        const clients = container.resolve(OAuthClients);

        expect(clients.get("webinyctl")).toEqual({
            id: "webinyctl",
            name: "webinyctl",
            type: "public",
            grantTypes: [
                "authorization_code",
                "refresh_token",
                "urn:ietf:params:oauth:grant-type:device_code"
            ],
            redirectUris: "loopback"
        });
        expect(clients.get("unknown-client")).toBe(null);
    });

    it("lets webinyctl redirect only to a loopback address, on any port", () => {
        const clients = new (BuiltInOAuthClients as any)() as OAuthClients.Interface;
        const client = clients.get("webinyctl")!;

        for (const allowed of [
            "http://127.0.0.1:53123/callback",
            "http://127.0.0.1:8080/",
            "http://[::1]:49152/cb?x=1"
        ]) {
            expect(RedirectUri.from(allowed).isAllowedFor(client)).toBe(true);
        }

        for (const refused of [
            "https://127.0.0.1:53123/callback",
            "http://localhost:53123/callback",
            "http://evil.example.com/callback",
            "http://127.0.0.1.evil.example.com/callback",
            "http://user:pass@127.0.0.1:53123/callback",
            "http://127.0.0.1:53123/callback#fragment",
            "not a url"
        ]) {
            expect(RedirectUri.from(refused).isAllowedFor(client)).toBe(false);
        }
    });
});
