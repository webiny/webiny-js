export interface Command {
    readonly key: string;
    /* Of the commands with the same `key` and `dedupKey` in a batch, only the first one is kept. */
    readonly dedupKey?: string;
}
