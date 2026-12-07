import { Result } from "@webiny/feature/api";
import { CredentialStore as Abstraction } from "./abstractions.js";
import { FileCredentials } from "./abstractions.js";
import { KeychainCredentials } from "./abstractions.js";
import type { ICredentialBackend } from "./abstractions.js";
import { CtlRuntime } from "~/features/runtime/abstractions.js";
import { Credentials } from "~/domain/Credentials.js";
import { CredentialStoreError } from "~/domain/errors.js";
import { ENV_CREDENTIAL_STORE } from "~/domain/constants.js";
import type { CredentialStoreKind } from "~/domain/Profile.js";
import type { Profile } from "~/domain/Profile.js";

class CredentialStoreImpl implements Abstraction.Interface {
    constructor(
        private keychain: KeychainCredentials.Interface,
        private file: FileCredentials.Interface,
        private runtime: CtlRuntime.Interface
    ) {}

    async get(profile: Profile) {
        const backend = this.backend(profile.credentialStore);
        const value = await backend.read(profile.name.toString());
        if (value.isFail()) {
            return Result.fail(value.error);
        }
        if (value.value === null) {
            return Result.ok(null);
        }
        return Result.ok(Credentials.fromStored(value.value));
    }

    async saveNew(profile: string, credentials: Credentials) {
        const forced = this.runtime.env[ENV_CREDENTIAL_STORE];
        if (forced === "file" || forced === "keychain") {
            const written = await this.backend(forced).write(profile, credentials.serialize());
            if (written.isFail()) {
                return Result.fail(written.error);
            }
            return Result.ok<CredentialStoreKind>(forced);
        }
        if (forced) {
            return Result.fail(
                new CredentialStoreError(
                    forced,
                    `${ENV_CREDENTIAL_STORE} must be "keychain" or "file".`
                )
            );
        }

        // The keychain when there is one; a 0600 file when it's missing or refuses.
        const inKeychain = await this.keychain.write(profile, credentials.serialize());
        if (inKeychain.isOk()) {
            await this.file.remove(profile);
            return Result.ok<CredentialStoreKind>("keychain");
        }
        const inFile = await this.file.write(profile, credentials.serialize());
        if (inFile.isFail()) {
            return Result.fail(inFile.error);
        }
        return Result.ok<CredentialStoreKind>("file");
    }

    async replace(profile: Profile, credentials: Credentials) {
        const backend = this.backend(profile.credentialStore);
        return backend.write(profile.name.toString(), credentials.serialize());
    }

    async delete(profile: string) {
        const fromFile = await this.file.remove(profile);
        if (fromFile.isFail()) {
            return Result.fail(fromFile.error);
        }
        // No keychain on this machine means there's nothing in it to delete.
        await this.keychain.remove(profile);
        return Result.ok();
    }

    private backend(kind: CredentialStoreKind): ICredentialBackend {
        if (kind === "keychain") {
            return this.keychain;
        }
        return this.file;
    }
}

export const CredentialStore = Abstraction.createImplementation({
    implementation: CredentialStoreImpl,
    dependencies: [KeychainCredentials, FileCredentials, CtlRuntime]
});
