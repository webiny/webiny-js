import type { IncomingMessage } from "node:http";
import type { Server } from "node:http";
import type { ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { AuthorizationResponse } from "~/domain/AuthorizationResponse.js";
import { LOOPBACK_CALLBACK_PATH } from "~/domain/constants.js";
import type { LoopbackListener } from "./abstractions.js";

const PAGE_STYLE =
    "font-family:system-ui,sans-serif;max-width:32rem;margin:15vh auto;padding:0 1rem;color:#222";

function page(title: string, text: string): string {
    return `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title></head><body style="${PAGE_STYLE}"><h1>${title}</h1><p>${text}</p></body></html>`;
}

/** One login's listener: it takes the first request to `/callback` and ignores the rest. */
export class HttpLoopbackSession implements LoopbackListener.Session {
    readonly redirectUri: string;
    private response: AuthorizationResponse | null = null;
    private onResponse: ((response: AuthorizationResponse) => void) | null = null;

    constructor(private readonly server: Server) {
        const address = server.address() as AddressInfo;
        this.redirectUri = `http://127.0.0.1:${address.port}${LOOPBACK_CALLBACK_PATH}`;
        server.on("request", (request, response) => this.handle(request, response));
    }

    waitForResponse(timeoutMs: number): Promise<AuthorizationResponse | null> {
        if (this.response) {
            return Promise.resolve(this.response);
        }
        return new Promise(resolve => {
            const timer = setTimeout(() => {
                this.onResponse = null;
                resolve(null);
            }, timeoutMs);
            this.onResponse = response => {
                clearTimeout(timer);
                resolve(response);
            };
        });
    }

    async close(): Promise<void> {
        this.server.closeAllConnections();
        await new Promise<void>(resolve => this.server.close(() => resolve()));
    }

    private handle(request: IncomingMessage, response: ServerResponse) {
        const url = new URL(request.url ?? "/", this.redirectUri);
        if (request.method !== "GET" || url.pathname !== LOOPBACK_CALLBACK_PATH || this.response) {
            response.writeHead(404, { "content-type": "text/plain" });
            response.end("Not found.");
            return;
        }

        const authorization = AuthorizationResponse.fromQuery(url.searchParams);
        this.response = authorization;

        let html = page(
            "Logged in to Webiny",
            "webinyctl has what it needs. You can close this tab and go back to the terminal."
        );
        if (authorization.isDenied()) {
            html = page("Login denied", "webinyctl wasn't given access. You can close this tab.");
        } else if (authorization.error) {
            html = page("Login failed", "Go back to the terminal to see why.");
        }
        response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        response.end(html);

        this.onResponse?.(authorization);
    }
}
