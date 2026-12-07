import { Abstraction } from "@webiny/di";
import type { Constructor } from "@webiny/di";
import type { HttpStreamSource } from "./HttpStreamBody.js";

/**
 * Which route the router matched, as seen from inside `handle()` — the `req.route` of Express-style
 * handlers. It is the definition without its `handler`, so a route (or anything wrapping one) can
 * tell WHICH route is running and act only on the one it cares about.
 */
export interface IMatchedRouteDefinition {
    readonly name: string;
    readonly method: string;
    readonly path: string;
}

export interface IHttpRequest {
    method: string;
    path: string;
    headers: Record<string, string>;
    query: Record<string, string>;
    pathParameters: Record<string, string>;
    body: any;
    /**
     * Set by `HttpRouter` once a route matches, so it is absent on the request a transport builds
     * and always present by the time `handle()` runs. Handlers should take
     * {@link HttpRouteHandler.Request}, where it is required.
     */
    route?: IMatchedRouteDefinition;
}

export interface IHttpResponse {
    statusCode: number;
    headers?: Record<string, string>;
    /**
     * Serialized `Set-Cookie` values. A separate field (not a header) because `Set-Cookie` is the
     * one response header that can legally repeat, which `headers: Record<string, string>` cannot
     * express. Transports map it to whatever their protocol needs — API Gateway's
     * `multiValueHeaders` / `cookies`, or a repeated header on a Node `ServerResponse`.
     */
    cookies?: string[];
    body?: any;
}

export interface CookieOptions {
    domain?: string;
    path?: string;
    expires?: Date;
    /**
     * Cookie lifetime in SECONDS — the `Max-Age` attribute value as the HTTP spec defines it.
     * Note this differs from Express, whose `maxAge` is in milliseconds.
     */
    maxAge?: number;
    httpOnly?: boolean;
    secure?: boolean;
    partitioned?: boolean;
    sameSite?: "strict" | "lax" | "none";
}

/**
 * The mutable response handed to every route as the second argument to `handle()` — the `res` of
 * Express-style handlers. Every method returns `this`, so a route can chain and then return the
 * builder directly:
 *
 * ```ts
 * async handle(request: IHttpRequest, response: IHttpResponseBuilder) {
 *     return response.status(201).cookie("sid", id, { httpOnly: true }).json({ id });
 * }
 * ```
 *
 * Returning it is optional: a route that mutates it and returns nothing gets the same response.
 * Routes returning a plain {@link IHttpResponse} keep working — anything set on the builder
 * (headers, cookies) is merged underneath the returned object, which wins on conflicts.
 */
export interface IHttpResponseBuilder {
    /** Set the status code. Defaults to 200. */
    status(statusCode: number): this;
    /** Set a single response header (header names are stored lowercase). */
    header(name: string, value: string): this;
    /** Merge multiple response headers at once. */
    setHeaders(headers: Record<string, string>): this;
    getHeader(name: string): string | undefined;
    removeHeader(name: string): this;
    /**
     * Set `Content-Type`. Accepts a full media type (`"image/png"`) or one of the shorthands
     * `json`, `text`, `html`, `xml`, `bin`.
     */
    type(contentType: string): this;
    /** Append a `Set-Cookie` value. Can be called multiple times for multiple cookies. */
    cookie(name: string, value: string, options?: CookieOptions): this;
    /** Append a `Set-Cookie` value that expires the cookie immediately. */
    clearCookie(name: string, options?: Omit<CookieOptions, "expires" | "maxAge">): this;
    /** JSON-serialize the body and set `Content-Type: application/json` (unless already set). */
    json(body?: any): this;
    /**
     * Set the body, inferring `Content-Type` when it hasn't been set: `text/html` for a string,
     * `application/octet-stream` for a Buffer/Uint8Array, `application/json` for anything else.
     */
    send(body?: any): this;
    /** Set the body with `Content-Type: text/plain`. */
    text(body: string): this;
    /** Set the body with `Content-Type: text/html`. */
    html(body: string): this;
    /** Set `Location` and a redirect status code (302 by default). */
    redirect(url: string, statusCode?: number): this;
    /** Set the body verbatim, without touching `Content-Type`. */
    end(body?: any): this;
    /**
     * Stream the response as server-sent events: sets the SSE headers and wraps `source` in an
     * {@link HttpStreamBody} so transports that can stream write each chunk as it is produced.
     *
     * Two of the headers are not obvious and are easy to omit, and omitting either yields a response
     * that looks correct yet never arrives incrementally: `no-transform` stops CloudFront (and other
     * proxies) compressing the body, which buffers chunks, and `x-accel-buffering: no` opts out of
     * nginx-family response buffering.
     *
     * `no-store` is not about delivery. Every stream that goes through here carries per-identity
     * output — an assistant's answer, an enrichment for one file — and `no-cache` alone permits an
     * intermediary to STORE the response and merely revalidate before reusing it. `no-store` is the
     * directive that forbids keeping a copy at all.
     *
     * Framing is the caller's job — `source` should yield complete `data: ...\n\n` records.
     */
    sse(source: HttpStreamSource): this;
    /** Materialize the transport-agnostic response. Called by the router; routes rarely need it. */
    toResponse(): IHttpResponse;
}

export interface IHttpRoute {
    /**
     * Handle the request. Either return a response (a plain {@link IHttpResponse}, or the
     * {@link IHttpResponseBuilder} passed in as `response`), or mutate `response` and return
     * nothing.
     */
    handle(
        request: IHttpRequest,
        response: IHttpResponseBuilder
    ): Promise<IHttpResponse | IHttpResponseBuilder | void>;
}

/**
 * What a route IS, separated from what it DOES.
 *
 * `method` and `path` are plain data, so the router matches a request without building anything.
 * `handler` is the route's implementation class — declared with
 * `HttpRouteHandler.createImplementation`, so it carries its own dependency metadata — and the
 * router builds it only once this definition matches.
 *
 * Resolving every route just to read its path used to drag in each one's whole dependency graph, so
 * a request for a static asset built the entire GraphQL engine, every contextual schema and the AI
 * provider before finding the route it wanted.
 */
export interface IHttpRouteDefinition {
    /**
     * Identifies this route so a decorator can pick it out.
     *
     * Decorators DO reach `HttpRouteDefinition` (unlike `HttpRouteHandler`, which the router builds
     * directly), so decorating it hands you every route in turn — `name` is how you tell which one
     * you have, and whether to wrap its handler or pass it through.
     */
    readonly name: string;
    readonly method: string;
    readonly path: string;
    readonly handler: Constructor<IHttpRoute>;
}

export interface IHttpRouter {
    route(request: IHttpRequest): Promise<IHttpResponse>;
}

export const HttpRouteDefinition = new Abstraction<IHttpRouteDefinition>("HttpRouteDefinition");
/**
 * Declares a route's request handling. One shared abstraction: the router never resolves it from the
 * container (that would build every route), it builds the ONE class a matched definition points at.
 * Declaring implementations through it is what attaches their dependency metadata.
 */
export const HttpRouteHandler = new Abstraction<IHttpRoute>("HttpRouteHandler");
export const HttpRouter = new Abstraction<IHttpRouter>("HttpRouter");

/**
 * Matches a request to its route and runs it. `HttpFeature` registers the route matcher both as
 * `HttpRouter`'s implementation, behind its decorators (errors, CORS, compression), and as this.
 *
 * A composition that runs routes in another container than the one `HttpRouter` is resolved in (a
 * tenant's scope) replaces `HttpRouter`'s implementation with a hand-off, and resolves this from
 * that container. Decorators of this run there, inside the hand-off; decorators of `HttpRouter` run
 * outside it.
 */
export const HttpRouteDispatcher = new Abstraction<IHttpRouter>("HttpRouteDispatcher");

/**
 * Request headers an extension's clients send, added to the ones the API allows in its CORS preflight
 * response. A browser fails the preflight for a header missing there and never sends the request, so
 * a custom header sent cross-origin must be registered here.
 */
export interface IHttpAllowedRequestHeaders {
    readonly headers: string[];
}

/**
 * Add request headers your clients send to the ones the API allows in its CORS preflight answer. The
 * list is read once per process, at start, with no tenant and no identity, so an implementation must
 * not depend on a tenant's or an identity's services.
 */
export const HttpAllowedRequestHeaders = new Abstraction<IHttpAllowedRequestHeaders>(
    "HttpAllowedRequestHeaders"
);

export namespace HttpAllowedRequestHeaders {
    export type Interface = IHttpAllowedRequestHeaders;
}

export namespace HttpRouteDefinition {
    export type Interface = IHttpRouteDefinition;
}

export namespace HttpRouteHandler {
    export type Interface = IHttpRoute;
    /**
     * The request handed to `handle()`: an {@link IHttpRequest} that has been through the router,
     * so {@link IMatchedRouteDefinition} is guaranteed rather than optional.
     */
    export type Request = IHttpRequest & { route: IMatchedRouteDefinition };
    /**
     * The response handed to `handle()` — the mutable builder, not the materialized
     * {@link IHttpResponse}. Shorthand for {@link IHttpResponseBuilder}.
     */
    export type Response = IHttpResponseBuilder;
}

export namespace HttpRouter {
    export type Interface = IHttpRouter;
}

export namespace HttpRouteDispatcher {
    export type Interface = IHttpRouter;
}

export class RouteNotFoundError extends Error {
    readonly code = "Kernel/Route/NotFound" as const;

    constructor(method: string, path: string) {
        super(`Route not found: ${method} ${path}`);
    }
}
