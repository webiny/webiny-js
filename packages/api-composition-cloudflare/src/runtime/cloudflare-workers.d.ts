/*
 * The package's types are checked with the DOM's `Request` and `Response`, and Cloudflare's own
 * differ, so this declares only the part of the base class that is used.
 */
declare module "cloudflare:workers" {
    import type { DurableObjectState } from "@cloudflare/workers-types";

    export abstract class DurableObject {
        protected readonly ctx: DurableObjectState;
        constructor(state: DurableObjectState, env: unknown);
    }
}
