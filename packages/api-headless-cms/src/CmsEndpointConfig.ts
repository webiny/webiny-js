import { AsyncLocalStorage } from "node:async_hooks";
import type { ApiEndpoint } from "~/types/index.js";
import { HeadlessCmsEndpointConfig } from "~/HeadlessCmsEndpointConfig.js";

export class CmsEndpointConfig implements HeadlessCmsEndpointConfig.Interface {
    // Calls for different endpoints can run in parallel in one request, so each keeps its own type.
    private readonly current = new AsyncLocalStorage<ApiEndpoint>();

    private constructor(private readonly defaultType: ApiEndpoint) {}

    public get type(): ApiEndpoint {
        return this.current.getStore() ?? this.defaultType;
    }

    public async run<T>(type: ApiEndpoint, cb: () => Promise<T>): Promise<T> {
        return this.current.run(type, cb);
    }

    public static create(type: ApiEndpoint): HeadlessCmsEndpointConfig.Interface {
        return new CmsEndpointConfig(type);
    }
}
