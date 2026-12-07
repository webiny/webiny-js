import { createAbstraction } from "@webiny/feature/api";

/** Opens a URL in the person's browser. */
export interface IBrowserOpener {
    // `false` when no browser could be opened; the URL is printed either way.
    open(url: string): Promise<boolean>;
}

export const BrowserOpener = createAbstraction<IBrowserOpener>("Ctl/BrowserOpener");

export namespace BrowserOpener {
    export type Interface = IBrowserOpener;
}
