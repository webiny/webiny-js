import { addToOutputs } from "./addToOutputs.js";
import { nodeScriptPath } from "./nodeScriptPath.js";

interface RunNodeScriptOptions {
    outputAs?: string;
    // Use it for values that grow with the PR. Linux allows 128 KB for one argument.
    stdin?: string;
}

const STDIN_END = "WEBINY_STDIN_END";

export const runNodeScript = (
    name: string,
    params: string = "",
    options: RunNodeScriptOptions = {}
) => {
    let cmd = `node ${nodeScriptPath(name)}`;
    if (options.stdin === undefined) {
        cmd += ` '${params}'`;
    } else {
        cmd += ` <<'${STDIN_END}'\n${options.stdin}\n${STDIN_END}\n`;
    }

    if (options.outputAs) {
        // The assignment keeps the exit code of the script. Inside `echo "$(...)"` it is lost,
        // and the step passes with an empty output.
        return [`output=$(${cmd})`, addToOutputs(options.outputAs, "$output")].join("\n");
    }

    return cmd;
};
