import { GatewayError } from "@webiny/app/errors/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";

export const MISSING_ANSWER_MESSAGE = "The request failed.";

/*
 * Runs a workflows operation through `unwrapGraphQLResponse` and also refuses an envelope with
 * neither data nor error (R346): every workflows operation answers with data, so a missing answer
 * is a `GatewayError` too. `isAnswer` says what counts as an answer; by default anything but
 * `null` and `undefined` (`folderExists` answers `false`).
 */
export async function requireEnvelopeData<TData>(
    call: () => Promise<GraphQLResponseEnvelope<TData | null>>,
    isAnswer: (data: TData | null | undefined) => data is TData = isPresent
): Promise<TData> {
    const data = await unwrapGraphQLResponse(call);
    if (!isAnswer(data)) {
        throw new GatewayError({ message: MISSING_ANSWER_MESSAGE });
    }
    return data;
}

function isPresent<TData>(data: TData | null | undefined): data is TData {
    return data !== null && data !== undefined;
}
