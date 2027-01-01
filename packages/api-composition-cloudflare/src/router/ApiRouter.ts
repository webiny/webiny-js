import { ObjectLoad } from "./ObjectLoad.js";
import type { RouterEnv } from "./types.js";

// A GraphQL query is a POST too, and the router can't tell it from a mutation.
const READ_METHODS = ["GET", "HEAD", "OPTIONS"];

export class ApiRouter {
    private readonly load = new ObjectLoad();

    async route(request: Request, env: RouterEnv): Promise<Response> {
        const names = this.getObjectNames(env);
        if (names.length === 0) {
            return this.unavailable(request, "WEBINY_API_OBJECTS names no API objects.");
        }

        const first = this.load.pickLeastBusy(names);
        try {
            return await this.send(first, request, env);
        } catch (error) {
            // A write may already have run, so it's never sent twice.
            if (!READ_METHODS.includes(request.method)) {
                return this.unavailable(request, error);
            }
        }

        const others = names.filter(name => name !== first);
        const second = this.load.pickLeastBusy(others.length > 0 ? others : names);
        try {
            return await this.send(second, request, env);
        } catch (error) {
            return this.unavailable(request, error);
        }
    }

    private send(name: string, request: Request, env: RouterEnv): Promise<Response> {
        return this.load.track(name, () => env.API_OBJECTS.getByName(name).fetch(request));
    }

    private getObjectNames(env: RouterEnv): string[] {
        return (env.WEBINY_API_OBJECTS ?? "")
            .split(",")
            .map(name => name.trim())
            .filter(Boolean);
    }

    private unavailable(request: Request, reason: unknown): Response {
        // oxlint-disable-next-line no-console -- the router loads no logger.
        console.error("No API object answered:", reason);
        return Response.json(
            { message: "The API can't be reached right now. Try again in a moment." },
            {
                status: 503,
                headers: {
                    "retry-after": "1",
                    "access-control-allow-origin": request.headers.get("origin") ?? "*",
                    "access-control-allow-credentials": "true",
                    vary: "origin"
                }
            }
        );
    }
}
