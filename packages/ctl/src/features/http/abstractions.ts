import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NetworkError } from "~/domain/errors.js";

export interface HttpResponse {
    status: number;
    // The parsed JSON body, or `null` when there's none or it isn't JSON.
    body: unknown;
}

/** Plain HTTP to the authorization server. A failure to connect is a `NetworkError`. */
export interface IHttpClient {
    getJson(url: string): Promise<Result<HttpResponse, NetworkError>>;
    // An `application/x-www-form-urlencoded` POST, as every OAuth endpoint takes.
    postForm(
        url: string,
        params: Record<string, string>
    ): Promise<Result<HttpResponse, NetworkError>>;
}

export const HttpClient = createAbstraction<IHttpClient>("Ctl/HttpClient");

export namespace HttpClient {
    export type Interface = IHttpClient;
    export type Response = HttpResponse;
}
