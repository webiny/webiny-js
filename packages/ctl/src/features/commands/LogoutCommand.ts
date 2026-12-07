import { CtlCommand as Abstraction } from "./abstractions.js";
import { LogoutUseCase } from "~/features/logout/abstractions.js";

class LogoutCommandImpl implements Abstraction.Interface {
    constructor(private logout: LogoutUseCase.Interface) {}

    definition(): Abstraction.Definition {
        return {
            command: "logout",
            describe:
                "Revoke the profile's login on the server and delete its tokens from this machine.",
            run: args => {
                return this.logout.execute(args.string("profile"));
            }
        };
    }
}

export const LogoutCommand = Abstraction.createImplementation({
    implementation: LogoutCommandImpl,
    dependencies: [LogoutUseCase]
});
