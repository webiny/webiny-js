import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";

export interface ResultDeferred<T> {
    promise: Promise<Result<T, GatewayError>>;
    // Settles the call with `Result.ok(value)`.
    resolve(value: T): void;
    // Settles the call with a failed `Result`; anything but a `GatewayError` becomes one.
    reject(error: unknown): void;
}

// A use case call a test settles by hand, to hold it open.
export const createResultDeferred = <T>(): ResultDeferred<T> => {
    let settle: (result: Result<T, GatewayError>) => void = () => undefined;
    const promise = new Promise<Result<T, GatewayError>>(resolve => {
        settle = resolve;
    });
    return {
        promise,
        resolve: value => settle(Result.ok(value)),
        reject: error => settle(Result.fail(GatewayError.from(error)))
    };
};
