import { Abstraction } from "@webiny/di";
import type { WcpEnvironment } from "@webiny/wcp";
import type { ProjectStatusMessage } from "@webiny/wcp/types.js";
import type { WcpProjectDto } from "./types.js";

export interface IWcpGateway {
    fetchProject(): Promise<WcpProjectDto | null>;
}

export const WcpGateway = new Abstraction<IWcpGateway>("WcpGateway");

export namespace WcpGateway {
    export type Interface = IWcpGateway;
}

export interface IWcpService {
    getStatusMessage(): ProjectStatusMessage | null;
    getEnvironment(): WcpEnvironment | null;
}

export const WcpService = new Abstraction<IWcpService>("WcpService");

export namespace WcpService {
    export type Interface = IWcpService;
}
