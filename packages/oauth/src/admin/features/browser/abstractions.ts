import { createAbstraction } from "@webiny/feature/admin";
import type { BrowserLocationDto } from "~/admin/domain/types.js";

/**
 * The browser's address bar: where Admin is open, and leaving Admin for a client's loopback
 * address, which the router can't reach.
 */
export interface IBrowserLocationGateway {
    current(): BrowserLocationDto;
    // A full page load of another origin; nothing after it runs.
    leaveTo(url: string): void;
}

export const BrowserLocationGateway = createAbstraction<IBrowserLocationGateway>(
    "OAuth/BrowserLocationGateway"
);

export namespace BrowserLocationGateway {
    export type Interface = IBrowserLocationGateway;
}
