import { createFeature } from "@webiny/feature/api";
import { LoginCommand } from "./LoginCommand.js";
import { LogoutCommand } from "./LogoutCommand.js";
import { WhoamiCommand } from "./WhoamiCommand.js";
import { StatusCommand } from "./StatusCommand.js";
import { ProfilesCommand } from "./ProfilesCommand.js";
import { CommandLine } from "./CommandLine.js";

export const CommandsFeature = createFeature({
    name: "Ctl/Commands",
    register(container) {
        container.register(LoginCommand);
        container.register(LogoutCommand);
        container.register(WhoamiCommand);
        container.register(StatusCommand);
        container.register(ProfilesCommand);
        container.register(CommandLine).inSingletonScope();
    }
});
