import { createAbstraction } from "@webiny/feature/api";
import type { WcpEnvironment } from "@webiny/wcp";

export interface IWcpEnvironmentProvider {
    get(): Promise<WcpEnvironment | null>;
}

export const WcpEnvironmentProvider =
    createAbstraction<IWcpEnvironmentProvider>("WcpEnvironmentProvider");

export namespace WcpEnvironmentProvider {
    export type Interface = IWcpEnvironmentProvider;
}
