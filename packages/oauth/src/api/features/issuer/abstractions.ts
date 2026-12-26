import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { IssuerUnknownError } from "~/api/domain/errors.js";

export interface IOAuthIssuerRequest {
    headers: Record<string, string>;
}

/**
 * The authorization server's issuer identifier (RFC 8414): the API's public URL, e.g.
 * `https://api.example.com`, or `http://localhost:3001/api` behind the standalone dev proxy. Every
 * endpoint Webiny advertises is under it, and its tokens carry it as `iss`.
 */
export interface IOAuthIssuer {
    get(request: IOAuthIssuerRequest): Promise<Result<string, IssuerUnknownError>>;
}

export const OAuthIssuer = createAbstraction<IOAuthIssuer>("OAuth/Issuer");

export namespace OAuthIssuer {
    export type Interface = IOAuthIssuer;
    export type Request = IOAuthIssuerRequest;
}
