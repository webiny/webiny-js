import React from "react";
import { isWatchRun } from "~/utils/watchRun.js";

export interface WatchIsProps {
    children: React.ReactNode;
}

/*
 * Renders its children only under `webiny watch`, i.e. in local development. A build, a deploy and
 * `webiny serve` render the config without them.
 */
export const WatchIs: React.FC<WatchIsProps> = ({ children }) => {
    if (!isWatchRun()) {
        return null;
    }

    return <>{children}</>;
};

/*
 * Renders its children everywhere except under `webiny watch`: in a build, a deploy and
 * `webiny serve`.
 */
export const WatchIsNot: React.FC<WatchIsProps> = ({ children }) => {
    if (isWatchRun()) {
        return null;
    }

    return <>{children}</>;
};
