import { createAbstraction } from "@webiny/feature/api";
import type { OAuthClient } from "~/api/domain/OAuthClient.js";

/** The clients Webiny issues tokens to. Only the first-party CLI for now. */
export interface IOAuthClients {
    get(clientId: string): OAuthClient | null;
}

export const OAuthClients = createAbstraction<IOAuthClients>("OAuth/Clients");

export namespace OAuthClients {
    export type Interface = IOAuthClients;
}
