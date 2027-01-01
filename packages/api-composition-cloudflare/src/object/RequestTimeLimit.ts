import { RequestTimedOutError } from "./RequestTimedOutError.js";

const LIMIT_MS = 30_000;

/*
 * Until the answer starts. A streamed one may take longer, and work that is running isn't stopped:
 * a write can still finish after its caller got the error.
 */
export class RequestTimeLimit {
    async apply<T>(answer: Promise<T>): Promise<T> {
        let timer: ReturnType<typeof setTimeout> | undefined;
        const timeout = new Promise<never>((_, reject) => {
            timer = setTimeout(() => reject(new RequestTimedOutError(LIMIT_MS)), LIMIT_MS);
        });
        try {
            return await Promise.race([answer, timeout]);
        } finally {
            clearTimeout(timer);
        }
    }
}
