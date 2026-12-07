import { BINARY_NAME } from "./constants.js";
import { ProfileName } from "./ProfileName.js";
import type { ApiUrl } from "./ApiUrl.js";

/**
 * The exact command that logs in again. It goes into every "log in first" error, so an agent can
 * hand it to the person as it is.
 */
export class LoginInstruction {
    private constructor(private readonly command: string) {}

    // When there's no profile yet, so the URL isn't known.
    static generic(): LoginInstruction {
        return new LoginInstruction(`${BINARY_NAME} login <api-url>`);
    }

    /**
     * For a known profile. `--profile` is added only when the profile has a name of its own,
     * because logging in to the URL alone recreates the profile under its derived name.
     */
    static forProfile(name: ProfileName, apiUrl: ApiUrl, tenant: string): LoginInstruction {
        const derived = ProfileName.derive(apiUrl, tenant);
        if (derived.equals(name)) {
            return new LoginInstruction(`${BINARY_NAME} login ${apiUrl.toString()}`);
        }
        return new LoginInstruction(
            `${BINARY_NAME} login ${apiUrl.toString()} --profile ${name.toString()}`
        );
    }

    toString(): string {
        return this.command;
    }
}
