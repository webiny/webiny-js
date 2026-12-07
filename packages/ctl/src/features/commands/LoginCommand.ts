import { CtlCommand as Abstraction } from "./abstractions.js";
import { LoginUseCase } from "~/features/login/abstractions.js";

class LoginCommandImpl implements Abstraction.Interface {
    constructor(private login: LoginUseCase.Interface) {}

    definition(): Abstraction.Definition {
        return {
            command: "login [api-url]",
            describe:
                "Log in to a Webiny API: approve in the browser (or with a code, --device) and save the login as a profile.",
            options: {
                device: {
                    type: "boolean",
                    default: false,
                    describe:
                        "Log in with a code entered on Admin's Device page, for machines without a browser."
                },
                browser: {
                    type: "boolean",
                    default: true,
                    describe: "Open the browser. --no-browser only prints the URL to open."
                }
            },
            examples: [
                ["$0 login https://d1234.cloudfront.net", "Log in in the browser."],
                ["$0 login https://d1234.cloudfront.net --device", "Log in with a code."],
                ["$0 login --profile staging", "Log in again to a saved profile."]
            ],
            run: args => {
                return this.login.execute({
                    apiUrl: args.string("api-url"),
                    profile: args.string("profile"),
                    device: args.boolean("device"),
                    openBrowser: args.boolean("browser")
                });
            }
        };
    }
}

export const LoginCommand = Abstraction.createImplementation({
    implementation: LoginCommandImpl,
    dependencies: [LoginUseCase]
});
