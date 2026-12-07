import { CtlCommand as Abstraction } from "./abstractions.js";
import { StatusUseCase } from "~/features/status/abstractions.js";

class StatusCommandImpl implements Abstraction.Interface {
    constructor(private status: StatusUseCase.Interface) {}

    definition(): Abstraction.Definition {
        return {
            command: "status",
            describe:
                "Show whether this machine is logged in, to which API and tenant, without contacting the server.",
            run: args => {
                return this.status.execute(args.string("profile"));
            }
        };
    }
}

export const StatusCommand = Abstraction.createImplementation({
    implementation: StatusCommandImpl,
    dependencies: [StatusUseCase]
});
