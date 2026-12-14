import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";

export interface ResultDeferred<T> {
    promise: Promise<Result<T, DomainError>>;
    // Settles the call with `Result.ok(value)`.
    resolve(value: T): void;
    // Settles the call with a failed `Result`; anything but a `DomainError` becomes one.
    reject(error: unknown): void;
}

// A use case call a test settles by hand, to hold it open.
export const createResultDeferred = <T>(): ResultDeferred<T> => {
    let settle: (result: Result<T, DomainError>) => void = () => undefined;
    const promise = new Promise<Result<T, DomainError>>(resolve => {
        settle = resolve;
    });
    return {
        promise,
        resolve: value => settle(Result.ok(value)),
        reject: error => settle(Result.fail(DomainError.from(error)))
    };
};
