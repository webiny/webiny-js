import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export async function runTsc(tscPath, args, cwd) {
    try {
        await execFileAsync(tscPath, args, {
            cwd,
            encoding: "utf8",
            maxBuffer: 10 * 1024 * 1024
        });
    } catch (error) {
        const output = [error.stdout, error.stderr].filter(Boolean).join("\n").trim();
        throw { message: output || error.message || "TypeScript compilation failed." };
    }
}
