import { rm } from "node:fs/promises";
import { Result } from "@webiny/feature/api";
import { FileCredentials as Abstraction } from "./abstractions.js";
import { CtlHome } from "~/features/home/abstractions.js";
import { JsonFile } from "~/features/home/JsonFile.js";
import { CredentialStoreError } from "~/domain/errors.js";

const STORE = "file";

/** `~/.webinyctl/credentials/<profile>.json`, mode 0600, in a 0700 folder. */
class FileCredentialsImpl implements Abstraction.Interface {
    readonly kind = STORE;

    constructor(private home: CtlHome.Interface) {}

    async read(profile: string) {
        const file = new JsonFile(this.home.credentialsFile(profile));
        const json = await file.read();
        if (json.isFail()) {
            return Result.fail(new CredentialStoreError(STORE, json.error.message));
        }
        const value = json.value;
        if (value && typeof value === "object" && "credentials" in value) {
            if (typeof value.credentials === "string") {
                return Result.ok(value.credentials);
            }
        }
        return Result.ok(null);
    }

    async write(profile: string, value: string) {
        await this.home.ensure();
        const file = new JsonFile(this.home.credentialsFile(profile));
        const written = await file.write({ credentials: value });
        if (written.isFail()) {
            return Result.fail(new CredentialStoreError(STORE, written.error.message));
        }
        return Result.ok();
    }

    async remove(profile: string) {
        try {
            await rm(this.home.credentialsFile(profile), { force: true });
            return Result.ok();
        } catch (error) {
            const reason = error instanceof Error ? error.message : String(error);
            return Result.fail(new CredentialStoreError(STORE, reason));
        }
    }
}

export const FileCredentials = Abstraction.createImplementation({
    implementation: FileCredentialsImpl,
    dependencies: [CtlHome]
});
