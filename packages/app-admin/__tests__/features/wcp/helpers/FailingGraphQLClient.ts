import type { GraphQLClient } from "@webiny/app/features/graphqlClient/index.js";

export class FailingGraphQLClient implements GraphQLClient.Interface {
    constructor(private error: unknown) {}

    async execute<TResult>(): Promise<TResult> {
        throw this.error;
    }
}
