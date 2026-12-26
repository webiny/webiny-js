import { GatewayError } from "@webiny/app/errors/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import type { UnwrappedGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";

export class ApiEnvelope {
    private static readonly MISSING_ANSWER_MESSAGE = "The request failed.";

    static async data<TData, TMeta = unknown>(
        call: () => Promise<GraphQLResponseEnvelope<TData | null, TMeta>>,
        isAnswer: (data: TData | null | undefined) => data is TData = ApiEnvelope.isPresent
    ): Promise<UnwrappedGraphQLResponse<TData, TMeta>> {
        const { data, ...rest } = await unwrapGraphQLResponse(call);
        if (!isAnswer(data)) {
            throw new GatewayError({ message: ApiEnvelope.MISSING_ANSWER_MESSAGE });
        }
        return { data, ...rest };
    }

    private static isPresent<TData>(data: TData | null | undefined): data is TData {
        return data !== null && data !== undefined;
    }
}
