import { addToOutputs } from "./addToOutputs.js";

// The assignment fails the step when the command fails, which `echo "x=$(command)"` does not.
export const addCommandToOutputs = (key: string, command: string) => {
    const assignOutput = `output=$(${command})`;
    const writeOutput = addToOutputs(key, "$output");

    return [assignOutput, writeOutput].join("\n");
};
