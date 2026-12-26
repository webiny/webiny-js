import { createAbstraction } from "@webiny/project/abstractions/createAbstraction.js";

/**
 * During `webiny watch`, a forwarded function runs on this machine with the env of the deployed
 * function. A path in that env that points into the deployed code (Lambda unpacks it into
 * `/var/task`) doesn't exist here. An extension that puts such a file into the code, and a path to
 * it into the env, says here which file on this machine stands for it, typically from an
 * `ApiBeforeWatch` hook. Every local invocation then gets the env with those paths replaced.
 */
export interface IWatchLocalFilesService {
    /**
     * `lambdaPath`, a file in a deployed function's code (e.g. `/var/task/ca.pem`), is `localPath`
     * on this machine during the watch session.
     */
    set(lambdaPath: string, localPath: string): void;

    /**
     * The deployed function's env as a local invocation gets it: every registered path replaced,
     * also where a value holds it inside other text (e.g. a JSON setting).
     */
    toLocalEnv(env: Record<string, string>): Record<string, string>;
}

export const WatchLocalFilesService =
    createAbstraction<IWatchLocalFilesService>("WatchLocalFilesService");

export namespace WatchLocalFilesService {
    export type Interface = IWatchLocalFilesService;
}
