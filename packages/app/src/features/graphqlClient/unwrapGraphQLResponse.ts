import { GatewayError } from "~/errors/GatewayError.js";

export interface GraphQLResponseEnvelopeError {
    code?: string | null;
    message?: string | null;
    data?: any;
}

/**
 * The `{ data, error }` envelope a Webiny GraphQL operation answers with. A list operation's
 * envelope also has `meta` (cursor, hasMoreItems, totalCount) next to `data`.
 */
export interface GraphQLResponseEnvelope<TData, TMeta = unknown> {
    data: TData;
    meta?: TMeta;
    error?: GraphQLResponseEnvelopeError | null;
}

/**
 * What `unwrapGraphQLResponse` returns: always an object with the envelope's `data`, plus its
 * `meta` when the envelope has one (a list operation).
 */
export interface UnwrappedGraphQLResponse<TData, TMeta = unknown> {
    data: TData;
    meta?: TMeta;
}

interface GraphQLErrorLike {
    message?: string;
    extensions?: {
        code?: string;
    };
}

const DEFAULT_MESSAGE = "The operation failed.";

/**
 * Runs a GraphQL gateway's call and normalizes its outcome: returns the envelope's `data`, or
 * throws a `GatewayError`. It saves a gateway the envelope check, the try/catch and building the
 * error. Using it is optional: a gateway may do the same by hand, as long as it only throws
 * `GatewayError`.
 *
 * - A `GatewayError` the callback throws is rethrown unchanged.
 * - Anything else the callback throws becomes a `GatewayError`: the first GraphQL error's message
 *   and `extensions.code` when it carries GraphQL `errors` as its `cause`, otherwise its own
 *   `code`, `message` and `data` (for example a non-200 response's `{ code, message }`), and
 *   `"Core/Error/Unknown"` when it has no code.
 * - An envelope with an `error` becomes a `GatewayError` with exactly the envelope's `code`,
 *   `message` and `data`.
 * - Otherwise it returns `{ data, meta? }`: `data` as the envelope has it, `null` included, and
 *   `meta` when the envelope has one (a list operation's pagination), typed from the envelope's
 *   `meta`. Every call reads its result the same way: `const { data } = await ...`, or
 *   `const { data, meta } = await ...` for a list. Turning `null` data into a NotFound error is the
 *   repository's job, because only it knows which one applies.
 *
 * It doesn't read or map codes.
 */
export async function unwrapGraphQLResponse<TData, TMeta = unknown>(
    call: () => Promise<GraphQLResponseEnvelope<TData, TMeta>>
): Promise<UnwrappedGraphQLResponse<TData, TMeta>> {
    let envelope: GraphQLResponseEnvelope<TData, TMeta> | null | undefined;
    try {
        envelope = await call();
    } catch (error) {
        throw toGatewayError(error);
    }

    if (!envelope) {
        throw new GatewayError({ message: "The operation returned no response." });
    }

    if (envelope.error) {
        throw new GatewayError({
            code: envelope.error.code,
            message: envelope.error.message || DEFAULT_MESSAGE,
            data: envelope.error.data
        });
    }

    if ("meta" in envelope) {
        return { data: envelope.data, meta: envelope.meta };
    }

    return { data: envelope.data };
}

function toGatewayError(error: unknown): GatewayError {
    const graphQLErrors = getGraphQLErrors(error);
    if (!graphQLErrors) {
        return GatewayError.from(error);
    }

    const [first] = graphQLErrors;
    return new GatewayError({
        code: first.extensions?.code,
        message: first.message || DEFAULT_MESSAGE,
        data: { errors: graphQLErrors }
    });
}

function getGraphQLErrors(error: unknown): GraphQLErrorLike[] | null {
    if (!(error instanceof Error) || error instanceof GatewayError) {
        return null;
    }

    const cause = (error as Error & { cause?: unknown }).cause;
    if (!Array.isArray(cause) || cause.length === 0) {
        return null;
    }

    return cause as GraphQLErrorLike[];
}
