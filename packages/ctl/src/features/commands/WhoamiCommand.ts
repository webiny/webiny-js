import { CtlCommand as Abstraction } from "./abstractions.js";
import { WhoamiUseCase } from "~/features/whoami/abstractions.js";

class WhoamiCommandImpl implements Abstraction.Interface {
    constructor(private whoami: WhoamiUseCase.Interface) {}

    definition(): Abstraction.Definition {
        return {
            command: "whoami",
            describe: "Show who the login acts as, in which tenant, and when it expires.",
            run: args => {
                return this.whoami.execute(args.string("profile"));
            }
        };
    }
}

export const WhoamiCommand = Abstraction.createImplementation({
    implementation: WhoamiCommandImpl,
    dependencies: [WhoamiUseCase]
});
