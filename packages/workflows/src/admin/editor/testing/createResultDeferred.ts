import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";

export interface ResultDeferred<T> {
    promise: Promise<Result<T, DomainError>>;
    resolve(value: T): void;
    reject(error: unknown): void;
}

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
