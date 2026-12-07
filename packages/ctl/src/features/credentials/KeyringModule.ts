import { KeyringModule as Abstraction } from "./abstractions.js";

// Imported on first use, so commands that never touch credentials don't load a native module.
class NapiKeyringModule implements Abstraction.Interface {
    async load() {
        try {
            const keyring = await import("@napi-rs/keyring");
            return (service: string, account: string): Abstraction.Entry => {
                return new keyring.AsyncEntry(service, account);
            };
        } catch {
            return null;
        }
    }
}

export const KeyringModule = Abstraction.createImplementation({
    implementation: NapiKeyringModule,
    dependencies: []
});
