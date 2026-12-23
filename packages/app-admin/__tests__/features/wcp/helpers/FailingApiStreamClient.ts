import type { ApiStreamClient } from "@webiny/app/features/apiStreamClient/index.js";

export class FailingApiStreamClient implements ApiStreamClient.Interface {
    constructor(private error: unknown) {}

    async execute(): Promise<ApiStreamClient.Response> {
        throw this.error;
    }
}
