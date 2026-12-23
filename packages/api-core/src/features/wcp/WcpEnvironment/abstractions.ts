import { createAbstraction } from "@webiny/feature/api";
import type { WcpEnvironment } from "@webiny/wcp";

export interface IWcpEnvironmentProvider {
    // `null` when the project isn't linked to WCP or WCP couldn't say which environment it is.
    get(): Promise<WcpEnvironment | null>;
}

export const WcpEnvironmentProvider =
    createAbstraction<IWcpEnvironmentProvider>("WcpEnvironmentProvider");

export namespace WcpEnvironmentProvider {
    export type Interface = IWcpEnvironmentProvider;
}
