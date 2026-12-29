import type { ApiEndpoint } from "~/types/index.js";
import { createAbstraction } from "@webiny/feature/api";

export interface IHeadlessCmsEndpointConfig {
    readonly type: ApiEndpoint;
    run<T>(type: ApiEndpoint, cb: () => Promise<T>): Promise<T>;
}

export const HeadlessCmsEndpointConfig = createAbstraction<IHeadlessCmsEndpointConfig>(
    "HeadlessCmsEndpointConfig"
);

export namespace HeadlessCmsEndpointConfig {
    export type Interface = IHeadlessCmsEndpointConfig;
}
