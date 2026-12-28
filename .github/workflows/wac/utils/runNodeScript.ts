import { addCommandToOutputs } from "./addCommandToOutputs.js";
import { nodeScriptPath } from "./nodeScriptPath.js";

interface RunNodeScriptOptions {
    outputAs?: string;
    // Values that grow with the PR go here, because Linux allows 128 KB for one argument.
    stdin?: string;
}

const STDIN_END = "WEBINY_STDIN_END";

export const runNodeScript = (
    name: string,
    params: string = "",
    options: RunNodeScriptOptions = {}
) => {
    let cmd = `node ${nodeScriptPath(name)} '${params}'`;
    if (options.stdin !== undefined) {
        cmd += ` <<'${STDIN_END}'\n${options.stdin}\n${STDIN_END}\n`;
    }

    if (options.outputAs) {
        return addCommandToOutputs(options.outputAs, cmd);
    }

    return cmd;
};
