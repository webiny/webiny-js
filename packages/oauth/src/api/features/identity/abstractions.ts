import { createAbstraction } from "@webiny/feature/api";
import type { Grant } from "~/api/domain/Grant.js";

/**
 * The grant this request's access token was checked against, kept for the rest of the request so
 * nothing reads it from storage a second time. Request state: one per request container.
 */
export interface IVerifiedGrant {
    set(grant: Grant): void;
    // `null` when the request's token didn't name this grant.
    get(grantId: string): Grant | null;
}

export const VerifiedGrant = createAbstraction<IVerifiedGrant>("OAuth/VerifiedGrant");

export namespace VerifiedGrant {
    export type Interface = IVerifiedGrant;
}
