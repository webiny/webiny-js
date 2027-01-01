/*
 * The router Worker. Visitors wait for its cold start, so it must stay tiny: nothing it imports may
 * import from `@webiny/*`.
 */
import { ApiRouter } from "./router/ApiRouter.js";
import type { RouterEnv } from "./router/types.js";

const router = new ApiRouter();

export default {
    fetch(request: Request, env: RouterEnv): Promise<Response> {
        return router.route(request, env);
    }
};
