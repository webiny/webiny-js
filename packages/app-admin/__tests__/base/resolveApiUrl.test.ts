import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { DefaultRuntimeConfig } from "@webiny/app/features/runtimeConfig/index.js";
import { resolveApiUrl as resolveApiUrlFrom } from "~/base/resolveApiUrl.js";
import { resolveGraphqlUrl as resolveGraphqlUrlFrom } from "~/base/resolveApiUrl.js";
import { resolveWebsocketUrl as resolveWebsocketUrlFrom } from "~/base/resolveApiUrl.js";

/** The `config.json` values each test sets. */
let values: Record<string, string> = {};

const resolveApiUrl = () => {
    const config = new DefaultRuntimeConfig(values);
    return resolveApiUrlFrom(config);
};
const resolveGraphqlUrl = () => {
    const config = new DefaultRuntimeConfig(values);
    return resolveGraphqlUrlFrom(config);
};
const resolveWebsocketUrl = () => {
    const config = new DefaultRuntimeConfig(values);
    return resolveWebsocketUrlFrom(config);
};

/** jsdom serves the page from here, which is what a relative API URL resolves against. */
const ORIGIN = "http://localhost:3000";

describe("resolveApiUrl", () => {
    beforeEach(() => {
        values = {};
    });

    it("resolves a relative API URL against the page origin", () => {
        /*
         * This is what the dev proxy sets. Keeping it relative is what lets one build run on
         * localhost, on a portless domain, and behind a reverse proxy without being rebuilt.
         */
        values.WEBINY_ADMIN_API_URL = "/api";

        expect(resolveApiUrl()).toBe(`${ORIGIN}/api`);
        expect(resolveGraphqlUrl()).toBe(`${ORIGIN}/api/graphql`);
    });

    it("leaves an absolute API URL alone, trailing slash aside", () => {
        values.WEBINY_ADMIN_API_URL = "https://api.example.com";
        expect(resolveApiUrl()).toBe("https://api.example.com");

        values.WEBINY_ADMIN_API_URL = "https://api.example.com/";
        expect(resolveApiUrl()).toBe("https://api.example.com");
    });

    it("falls back to same-origin when nothing is configured", () => {
        expect(resolveApiUrl()).toBe(ORIGIN);
        expect(resolveApiUrl()).not.toContain("undefined");

        values.WEBINY_ADMIN_API_URL = "undefined";
        expect(resolveApiUrl()).toBe(ORIGIN);
    });

    describe("websocket URL", () => {
        it("derives ws from a relative API URL instead of passing it through unchanged", () => {
            values.WEBINY_ADMIN_API_URL = "/api";

            // A plain `replace(/^http/, "ws")` would leave "/api" as-is, which is not a URL anything
            // can connect to.
            expect(resolveWebsocketUrl()).toBe("ws://localhost:3000/api/ws");
        });

        it("derives ws from an absolute API URL", () => {
            values.WEBINY_ADMIN_API_URL = "https://api.example.com";
            expect(resolveWebsocketUrl()).toBe("wss://api.example.com/ws");
        });

        it("prefers an explicitly configured websocket URL", () => {
            values.WEBINY_ADMIN_API_URL = "/api";
            values.WEBINY_ADMIN_WS_API_URL = "wss://ws.example.com/realtime";
            expect(resolveWebsocketUrl()).toBe("wss://ws.example.com/realtime");

            // The API Gateway URL is the socket itself; no path is appended to it.
            values.REACT_APP_WEBSOCKET_URL = "wss://aws.example.com";
            expect(resolveWebsocketUrl()).toBe("wss://aws.example.com");
        });

        it("resolves an explicit websocket URL that is relative", () => {
            // WEBINY_ADMIN_WS_API_URL wins over the API URL, so the dev proxy has to set it too. It
            // sets the same relative value, which is no use unless this branch resolves it as well.
            values.WEBINY_ADMIN_WS_API_URL = "/api/ws";

            expect(resolveWebsocketUrl()).toBe("ws://localhost:3000/api/ws");
        });

        it("drops a trailing slash from a ws(s) URL", () => {
            values.WEBINY_ADMIN_WS_API_URL = "wss://ws.example.com/ws/";
            expect(resolveWebsocketUrl()).toBe("wss://ws.example.com/ws");
        });

        it("is empty when there is nothing to derive from", () => {
            expect(resolveWebsocketUrl()).toBe("");
        });
    });
});
