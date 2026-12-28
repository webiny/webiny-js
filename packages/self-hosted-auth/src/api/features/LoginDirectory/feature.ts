import { createFeature } from "@webiny/feature/api";
import { AddExistingLoginsTask } from "./AddExistingLoginsTask.js";
import { AddMovingTenantsLogins } from "./AddMovingTenantsLogins.js";
import { ExistingLoginFinder } from "./ExistingLoginFinder.js";
import { ExistingLoginsIndexer } from "./ExistingLoginsIndexer.js";
import { ExistingLoginsTaskStarter } from "./ExistingLoginsTaskStarter.js";
import { LoginDirectory } from "./LoginDirectory.js";
import { LoginEmailsRepository } from "./LoginEmailsRepository.js";

export const LoginDirectoryFeature = createFeature({
    name: "LoginDirectoryFeature",
    register(container) {
        container.register(LoginEmailsRepository).inSingletonScope();
        container.register(ExistingLoginsIndexer).inSingletonScope();
        container.register(ExistingLoginsTaskStarter).inSingletonScope();
        container.register(ExistingLoginFinder).inSingletonScope();
        container.register(AddExistingLoginsTask);
        container.register(AddMovingTenantsLogins).inSingletonScope();
        container.register(LoginDirectory).inSingletonScope();
    }
});
