import { describe, it, expect } from "vitest";
import { Container } from "@webiny/di";
import { HttpAllowedRequestHeaders, HttpRouter } from "~/features/http/abstractions.js";
import { HttpRouterImpl } from "~/features/http/HttpRouter.js";
import { RequestContainer } from "~/features/kernel/RequestContainer.js";
import { CorsHeadersDecorator } from "~/features/http/decorators/CorsHeadersDecorator.js";
import type { IHttpRequest, IHttpRoute, IHttpResponse } from "~/features/http/abstractions.js";
import { registerHttpRouteInstance } from "~/features/testing/index.js";

const req = (method: string, path: string, origin?: string): IHttpRequest => ({
    method,
    path,
    headers: origin ? { origin } : {},
    query: {},
    pathParameters: {},
    body: undefined
});

describe("CorsHeadersDecorator", () => {
    it("should return 204 with CORS headers for OPTIONS", async () => {
        const container = new Container();
        container.register(HttpRouterImpl).inSingletonScope();
        container.registerInstance(RequestContainer, container);
        container.registerDecorator(CorsHeadersDecorator);
        const router = container.resolve(HttpRouter);

        const result = await router.route(req("OPTIONS", "/graphql", "https://example.com"));
        expect(result.statusCode).toBe(204);
        expect(result.headers?.["access-control-allow-origin"]).toBe("https://example.com");
        expect(result.headers?.["access-control-allow-methods"]).toContain("POST");
    });

    it("should allow every custom request header Webiny clients send", async () => {
        // A header missing from this list makes the browser fail the preflight CORS check and never
        // send the actual request — which surfaces as an opaque "Failed to fetch", not a 4xx.
        const container = new Container();
        container.register(HttpRouterImpl).inSingletonScope();
        container.registerInstance(RequestContainer, container);
        container.registerDecorator(CorsHeadersDecorator);
        const router = container.resolve(HttpRouter);

        const result = await router.route(req("OPTIONS", "/stream/x", "https://example.com"));
        const allowed = result.headers?.["access-control-allow-headers"] ?? "";

        for (const header of [
            "authorization",
            "x-webiny-authorization",
            "x-tenant",
            "content-type",
            // Sent by a streaming client whenever its request carries a body.
            "x-amz-content-sha256",
            // Sent on every request while the Admin previews a role.
            "x-webiny-assume-permissions",
            // Narrows the debugger's capture to some namespaces.
            "x-webiny-debug"
        ]) {
            expect(allowed).toContain(header);
        }
    });

    it("should also allow the request headers extensions register", async () => {
        const container = new Container();
        container.register(HttpRouterImpl).inSingletonScope();
        container.registerInstance(RequestContainer, container);
        container.registerInstance(HttpAllowedRequestHeaders, { headers: ["X-Custom-Site"] });
        container.registerDecorator(CorsHeadersDecorator);
        const router = container.resolve(HttpRouter);

        const result = await router.route(req("OPTIONS", "/graphql", "https://example.com"));
        const allowed = result.headers?.["access-control-allow-headers"] ?? "";

        expect(allowed).toContain("x-custom-site");
        expect(allowed).toContain("x-tenant");
    });

    it("should add CORS headers to normal responses", async () => {
        const container = new Container();

        const route: IHttpRoute = {
            async handle(_r: IHttpRequest): Promise<IHttpResponse> {
                return { statusCode: 200, headers: {}, body: "ok" };
            }
        };

        registerHttpRouteInstance(container, {
            method: "GET",

            path: "/test",

            route
        });
        container.register(HttpRouterImpl).inSingletonScope();
        container.registerInstance(RequestContainer, container);
        container.registerDecorator(CorsHeadersDecorator);
        const router = container.resolve(HttpRouter);

        const result = await router.route(req("GET", "/test", "https://example.com"));
        expect(result.headers?.["access-control-allow-origin"]).toBe("https://example.com");
        expect(result.headers?.["access-control-allow-credentials"]).toBe("true");
        expect(result.headers?.["vary"]).toBe("origin");
    });

    it("should keep the Vary values a route set", async () => {
        const container = new Container();
        const route: IHttpRoute = {
            async handle(_r: IHttpRequest): Promise<IHttpResponse> {
                return {
                    statusCode: 200,
                    headers: { vary: "Authorization, X-Tenant" },
                    body: "ok"
                };
            }
        };
        registerHttpRouteInstance(container, { method: "GET", path: "/test", route });
        container.register(HttpRouterImpl).inSingletonScope();
        container.registerInstance(RequestContainer, container);
        container.registerDecorator(CorsHeadersDecorator);
        const router = container.resolve(HttpRouter);

        const result = await router.route(req("GET", "/test", "https://example.com"));
        expect(result.headers?.["vary"]).toBe("authorization, x-tenant, origin");
    });

    it("should use * as origin when no origin header", async () => {
        const container = new Container();
        container.register(HttpRouterImpl).inSingletonScope();
        container.registerInstance(RequestContainer, container);
        container.registerDecorator(CorsHeadersDecorator);
        const router = container.resolve(HttpRouter);

        const result = await router.route(req("OPTIONS", "/test"));
        expect(result.headers?.["access-control-allow-origin"]).toBe("*");
    });

    it("should not allow credentials for other websites on private files", async () => {
        const container = new Container();

        const route: IHttpRoute = {
            async handle(_r: IHttpRequest): Promise<IHttpResponse> {
                return { statusCode: 200, headers: {}, body: "ok" };
            }
        };

        registerHttpRouteInstance(container, {
            method: "GET",
            path: "/private/*",
            route
        });
        container.register(HttpRouterImpl).inSingletonScope();
        container.registerInstance(RequestContainer, container);
        container.registerDecorator(CorsHeadersDecorator);
        const router = container.resolve(HttpRouter);

        for (const method of ["GET", "OPTIONS"]) {
            const result = await router.route(
                req(method, "/private/some-file.png", "https://attacker.example")
            );
            expect(result.headers?.["access-control-allow-origin"]).toBe("*");
            expect(result.headers?.["access-control-allow-credentials"]).toBeUndefined();
        }
    });
});
