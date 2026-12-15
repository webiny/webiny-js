import { GatewayError } from "@webiny/app/errors/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type {
    GraphQLResponseEnvelope,
    UnwrappedGraphQLResponse
} from "@webiny/app/features/graphqlClient/index.js";

export class ApiEnvelope {
    private static readonly MISSING_ANSWER_MESSAGE = "The request failed.";

    /*
     * Runs a workflows operation through `unwrapGraphQLResponse` and also refuses an envelope with
     * neither data nor error (R346): every workflows operation answers with data, so a missing answer
     * is a `GatewayError` too. `isAnswer` says what counts as an answer; by default anything but
     * `null` and `undefined` (`folderExists` answers `false`). Like `unwrapGraphQLResponse`, it
     * returns `{ data, meta? }`, with `meta` when the envelope has one (a list operation).
     */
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
