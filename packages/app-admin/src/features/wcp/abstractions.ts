import { Abstraction } from "@webiny/di";
import type { ProjectStatus } from "@webiny/wcp";
import type { WcpEnvironment } from "@webiny/wcp";
import type { WcpProject } from "./types.js";

export interface IWcpGateway {
    fetchProject(): Promise<WcpProject | null>;
}

export const WcpGateway = new Abstraction<IWcpGateway>("WcpGateway");

export namespace WcpGateway {
    export type Interface = IWcpGateway;
}

export interface IWcpService {
    getStatus(): ProjectStatus;
    getEnvironment(): WcpEnvironment | null;
    loadProject(): Promise<void>;
}

export const WcpService = new Abstraction<IWcpService>("WcpService");

export namespace WcpService {
    export type Interface = IWcpService;
}
