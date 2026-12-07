import { chmod } from "node:fs/promises";
import { readFile } from "node:fs/promises";
import { rename } from "node:fs/promises";
import { writeFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { Result } from "@webiny/feature/api";
import { ConfigFileError } from "~/domain/errors.js";

function errorMessage(error: unknown): string {
    if (error instanceof Error) {
        return error.message;
    }
    return String(error);
}

/**
 * A JSON file only its owner can read and write. Writes go to a temporary file that is renamed over
 * the old one, so a crash never leaves half a file, and two processes never interleave.
 */
export class JsonFile {
    constructor(private readonly path: string) {}

    // `null` when the file doesn't exist yet or isn't JSON.
    async read(): Promise<Result<unknown, ConfigFileError>> {
        let text: string;
        try {
            text = await readFile(this.path, "utf8");
        } catch (error) {
            if (error instanceof Error && "code" in error && error.code === "ENOENT") {
                return Result.ok(null);
            }
            return Result.fail(new ConfigFileError(this.path, errorMessage(error)));
        }
        try {
            return Result.ok(JSON.parse(text));
        } catch {
            return Result.ok(null);
        }
    }

    async write(data: unknown): Promise<Result<void, ConfigFileError>> {
        const suffix = randomBytes(6).toString("hex");
        const temporary = `${this.path}.${suffix}.tmp`;
        const json = JSON.stringify(data, null, 2);
        try {
            await writeFile(temporary, `${json}\n`, { mode: 0o600 });
            // `mode` only applies when the file is created; make sure of it anyway (umask).
            await chmod(temporary, 0o600);
            await rename(temporary, this.path);
        } catch (error) {
            return Result.fail(new ConfigFileError(this.path, errorMessage(error)));
        }
        return Result.ok();
    }
}
