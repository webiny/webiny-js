import { createImplementation } from "@webiny/di";
import { WatchLocalFilesService } from "~/abstractions/services/WatchLocalFilesService.js";

/** Lambda unpacks a function's code here. */
const LAMBDA_TASK_ROOT = "/var/task/";

export class DefaultWatchLocalFilesService implements WatchLocalFilesService.Interface {
    private readonly files = new Map<string, string>();

    set(lambdaPath: string, localPath: string): void {
        if (!lambdaPath.startsWith(LAMBDA_TASK_ROOT)) {
            throw new Error(
                `"${lambdaPath}" isn't a file in a deployed function's code: it must start with ${LAMBDA_TASK_ROOT}.`
            );
        }
        this.files.set(lambdaPath, localPath);
    }

    toLocalEnv(env: Record<string, string>): Record<string, string> {
        if (this.files.size === 0) {
            return env;
        }

        const localEnv: Record<string, string> = {};
        for (const [name, value] of Object.entries(env)) {
            localEnv[name] = typeof value === "string" ? this.toLocalValue(value) : value;
        }
        return localEnv;
    }

    private toLocalValue(value: string): string {
        if (!value.includes(LAMBDA_TASK_ROOT)) {
            return value;
        }

        let localValue = value;
        for (const [lambdaPath, localPath] of this.files) {
            // A JSON value holds the path JSON-escaped; a POSIX path needs no escaping, a Windows
            // one does (its backslashes).
            const replacement = this.isJsonString(value)
                ? JSON.stringify(localPath).slice(1, -1)
                : localPath;
            localValue = localValue.split(lambdaPath).join(replacement);
        }
        return localValue;
    }

    private isJsonString(value: string): boolean {
        const first = value.trimStart()[0];
        return first === "{" || first === "[";
    }
}

export const watchLocalFilesService = createImplementation({
    abstraction: WatchLocalFilesService,
    implementation: DefaultWatchLocalFilesService,
    dependencies: []
});
