import { Abstraction } from "@webiny/di";
import type { WcpEnvironment } from "@webiny/wcp";
import type { ILicense } from "@webiny/wcp/types.js";
import type { WcpProjectResult } from "./types.js";

export interface IWcpGateway {
    fetchProject(): Promise<WcpProjectResult | null>;
}

export const WcpGateway = new Abstraction<IWcpGateway>("WcpGateway");

export namespace WcpGateway {
    export type Interface = IWcpGateway;
}

export interface IWcpService {
    getProject(): ILicense;
    getEnvironment(): WcpEnvironment | null;
    isLoaded(): boolean;
    canUseFeature(featureName: string): boolean;
    loadProject(): Promise<void>;
}

export const WcpService = new Abstraction<IWcpService>("WcpService");

export namespace WcpService {
    export type Interface = IWcpService;
}
