export interface IErrorOptions {
    stack?: string;
}

type ErrorDataWithOptionalData<TData> = TData extends void
    ? { message: string; data?: never }
    : { message: string; data: TData };

/**
 * The member of `TError` whose `code` is any string (for example a gateway's error), narrowed to
 * the given literal `TCode`.
 */
type AnyCodeError<TError, TCode extends string> = TError extends { readonly code: infer TKnown }
    ? string extends TKnown
        ? TError & { readonly code: TCode }
        : never
    : never;

/**
 * The member of `TError` that declares `TCode` as its code. When no member declares it, the
 * any-code member, narrowed to `TCode`.
 */
type ErrorWithCode<TError, TCode extends string> = [
    Extract<TError, { readonly code: TCode }>
] extends [never]
    ? AnyCodeError<TError, TCode>
    : Extract<TError, { readonly code: TCode }>;

export abstract class BaseError<TData = void> extends Error {
    public abstract readonly code: string;
    public readonly data: TData extends void ? undefined : TData;

    protected constructor(input: ErrorDataWithOptionalData<TData>, options?: IErrorOptions) {
        super(input.message);
        this.stack = options?.stack;
        this.data = input.data as any;
    }

    /**
     * Checks the error's `code`. `code` autocompletes every code in the error's union and accepts
     * any other string. It narrows to the member that declares that code (so its `data` is typed),
     * or, for a code no member declares, to the any-code member with that literal code.
     *
     * It only compares codes, so it matches an error created in this process as well as an error
     * that arrived from elsewhere with the same code.
     */
    public is<TError extends BaseError<any>, TCode extends TError["code"]>(
        this: TError,
        code: TCode
    ): this is ErrorWithCode<TError, TCode> {
        return this.code === code;
    }
}

export namespace BaseError {
    export type ErrorOptions = IErrorOptions;
    export type WithCode<TError, TCode extends string> = ErrorWithCode<TError, TCode>;
}
