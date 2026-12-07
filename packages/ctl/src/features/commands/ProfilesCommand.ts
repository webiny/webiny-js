import { Result } from "@webiny/feature/api";
import { CtlCommand as Abstraction } from "./abstractions.js";
import { ListProfilesUseCase } from "~/features/manageProfiles/abstractions.js";
import { RemoveProfileUseCase } from "~/features/manageProfiles/abstractions.js";
import { UseProfileUseCase } from "~/features/manageProfiles/abstractions.js";
import { UsageError } from "~/domain/errors.js";

class ProfilesCommandImpl implements Abstraction.Interface {
    constructor(
        private list: ListProfilesUseCase.Interface,
        private use: UseProfileUseCase.Interface,
        private remove: RemoveProfileUseCase.Interface
    ) {}

    definition(): Abstraction.Definition {
        return {
            command: "profiles",
            describe:
                "List the saved logins (profiles), pick the current one, or remove one. A profile is one API URL and tenant.",
            subcommands: [
                {
                    command: "list",
                    describe: "List the profiles and which one is current.",
                    run: () => this.list.execute()
                },
                {
                    command: "use <name>",
                    describe: "Make a profile the one commands use when --profile isn't given.",
                    run: args => {
                        const name = args.string("name");
                        if (!name) {
                            return Promise.resolve(
                                Result.fail(new UsageError("Pass a profile name."))
                            );
                        }
                        return this.use.execute(name);
                    }
                },
                {
                    command: "remove <name>",
                    describe:
                        "Log out of a profile (revoking its login if the server is reachable) and forget it.",
                    run: args => {
                        const name = args.string("name");
                        if (!name) {
                            return Promise.resolve(
                                Result.fail(new UsageError("Pass a profile name."))
                            );
                        }
                        return this.remove.execute(name);
                    }
                }
            ],
            run: () => this.list.execute()
        };
    }
}

export const ProfilesCommand = Abstraction.createImplementation({
    implementation: ProfilesCommandImpl,
    dependencies: [ListProfilesUseCase, UseProfileUseCase, RemoveProfileUseCase]
});
