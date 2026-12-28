import { Abstraction } from "@webiny/di";
import type { ApiEndpoint } from "~/types/index.js";

export interface IHeadlessCmsEndpointConfig {
    readonly type: ApiEndpoint;
    run<T>(type: ApiEndpoint, cb: () => Promise<T>): Promise<T>;
}

export const HeadlessCmsEndpointConfig = new Abstraction<IHeadlessCmsEndpointConfig>(
    "HeadlessCmsEndpointConfig"
);
