import path from "node:path";
import { mkdir } from "node:fs/promises";
import { CtlHome as Abstraction } from "./abstractions.js";
import { CtlRuntime } from "~/features/runtime/abstractions.js";
import { ENV_HOME } from "~/domain/constants.js";

class CtlHomeImpl implements Abstraction.Interface {
    private readonly dir: string;
    private readonly isDefault: boolean;

    constructor(runtime: CtlRuntime.Interface) {
        const defaultDir = path.join(runtime.homeDir, ".webinyctl");
        const customDir = runtime.env[ENV_HOME];
        this.dir = defaultDir;
        this.isDefault = true;
        if (customDir) {
            this.dir = path.resolve(customDir);
            this.isDefault = this.dir === defaultDir;
        }
    }

    configFile(): string {
        return path.join(this.dir, "config.json");
    }

    credentialsFile(profile: string): string {
        return path.join(this.dir, "credentials", `${profile}.json`);
    }

    lockFile(profile: string): string {
        return path.join(this.dir, "locks", `${profile}.lock`);
    }

    keychainAccount(profile: string): string {
        if (this.isDefault) {
            return profile;
        }
        return `${profile} (${this.dir})`;
    }

    async ensure(): Promise<void> {
        await mkdir(this.dir, { recursive: true, mode: 0o700 });
        await mkdir(path.join(this.dir, "credentials"), { recursive: true, mode: 0o700 });
        await mkdir(path.join(this.dir, "locks"), { recursive: true, mode: 0o700 });
    }
}

export const CtlHome = Abstraction.createImplementation({
    implementation: CtlHomeImpl,
    dependencies: [CtlRuntime]
});
