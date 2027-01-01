export class RequestTimedOutError extends Error {
    constructor(readonly limitMs: number) {
        super(`The request didn't start answering within ${limitMs / 1000} seconds.`);
        this.name = "RequestTimedOutError";
    }
}
