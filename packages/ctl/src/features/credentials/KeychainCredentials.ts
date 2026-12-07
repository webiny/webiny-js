import { Result } from "@webiny/feature/api";
import { KeychainCredentials as Abstraction } from "./abstractions.js";
import { KeyringModule } from "./abstractions.js";
import { CtlHome } from "~/features/home/abstractions.js";
import { CredentialStoreError } from "~/domain/errors.js";
import { KEYCHAIN_SERVICE } from "~/domain/constants.js";

const STORE = "keychain";

function reason(error: unknown): string {
    if (error instanceof Error) {
        return error.message;
    }
    return String(error);
}

/** macOS Keychain, Windows Credential Manager or the Linux Secret Service: one entry per profile. */
class KeychainCredentialsImpl implements Abstraction.Interface {
    readonly kind = STORE;

    constructor(
        private keyring: KeyringModule.Interface,
        private home: CtlHome.Interface
    ) {}

    async read(profile: string) {
        const entry = await this.entry(profile);
        if (entry.isFail()) {
            return Result.fail(entry.error);
        }
        try {
            const value = await entry.value.getPassword();
            return Result.ok(value ?? null);
        } catch (error) {
            return Result.fail(new CredentialStoreError(STORE, reason(error)));
        }
    }

    async write(profile: string, value: string) {
        const entry = await this.entry(profile);
        if (entry.isFail()) {
            return Result.fail(entry.error);
        }
        try {
            await entry.value.setPassword(value);
            return Result.ok();
        } catch (error) {
            return Result.fail(new CredentialStoreError(STORE, reason(error)));
        }
    }

    async remove(profile: string) {
        const entry = await this.entry(profile);
        if (entry.isFail()) {
            return Result.fail(entry.error);
        }
        try {
            await entry.value.deletePassword();
            return Result.ok();
        } catch (error) {
            return Result.fail(new CredentialStoreError(STORE, reason(error)));
        }
    }

    private async entry(
        profile: string
    ): Promise<Result<KeyringModule.Entry, CredentialStoreError>> {
        const createEntry = await this.keyring.load();
        if (!createEntry) {
            return Result.fail(
                new CredentialStoreError(STORE, "the OS keychain library isn't available here.")
            );
        }
        try {
            const account = this.home.keychainAccount(profile);
            return Result.ok(createEntry(KEYCHAIN_SERVICE, account));
        } catch (error) {
            return Result.fail(new CredentialStoreError(STORE, reason(error)));
        }
    }
}

export const KeychainCredentials = Abstraction.createImplementation({
    implementation: KeychainCredentialsImpl,
    dependencies: [KeyringModule, CtlHome]
});
