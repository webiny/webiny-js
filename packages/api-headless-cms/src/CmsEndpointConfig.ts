import { AsyncLocalStorage } from "node:async_hooks";
import type { ApiEndpoint } from "~/types/index.js";
import type { IHeadlessCmsEndpointConfig } from "~/HeadlessCmsEndpointConfig.js";

export class CmsEndpointConfig implements IHeadlessCmsEndpointConfig {
    // Calls for different endpoints can run in parallel in one request, so each keeps its own type.
    private readonly current = new AsyncLocalStorage<ApiEndpoint>();

    constructor(private readonly defaultType: ApiEndpoint) {}

    get type(): ApiEndpoint {
        return this.current.getStore() ?? this.defaultType;
    }

    run<T>(type: ApiEndpoint, cb: () => Promise<T>): Promise<T> {
        return this.current.run(type, cb);
    }
}
