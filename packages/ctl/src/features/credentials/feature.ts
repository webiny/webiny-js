import { createFeature } from "@webiny/feature/api";
import { KeyringModule } from "./KeyringModule.js";
import { KeychainCredentials } from "./KeychainCredentials.js";
import { FileCredentials } from "./FileCredentials.js";
import { CredentialStore } from "./CredentialStore.js";

export const CredentialsFeature = createFeature({
    name: "Ctl/Credentials",
    register(container) {
        container.register(KeyringModule).inSingletonScope();
        container.register(KeychainCredentials).inSingletonScope();
        container.register(FileCredentials).inSingletonScope();
        container.register(CredentialStore).inSingletonScope();
    }
});
