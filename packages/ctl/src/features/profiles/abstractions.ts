import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { Profile } from "~/domain/Profile.js";
import type { ApiUrl } from "~/domain/ApiUrl.js";
import type { ConfigFileError } from "~/domain/errors.js";
import type { LoginRequiredError } from "~/domain/errors.js";
import type { ProfileNotFoundError } from "~/domain/errors.js";
import type { ProfileNameInvalidError } from "~/domain/errors.js";

/** The saved profiles and which one is current, in `config.json`. */
export interface IProfileRepository {
    list(): Promise<Result<Profile[], ConfigFileError>>;
    // For "no such profile" errors: the names there are. Empty when they can't be read.
    names(): Promise<string[]>;
    get(name: string): Promise<Result<Profile | null, ConfigFileError>>;
    findFor(apiUrl: ApiUrl, tenant: string): Promise<Result<Profile | null, ConfigFileError>>;
    // Adds the profile, or replaces the one with the same name.
    save(profile: Profile): Promise<Result<void, ConfigFileError>>;
    remove(name: string): Promise<Result<void, ConfigFileError>>;
    getCurrentName(): Promise<Result<string | null, ConfigFileError>>;
    setCurrent(name: string | null): Promise<Result<void, ConfigFileError>>;
}

export const ProfileRepository = createAbstraction<IProfileRepository>("Ctl/ProfileRepository");

export namespace ProfileRepository {
    export type Interface = IProfileRepository;
}

type SelectError =
    | LoginRequiredError
    | ProfileNotFoundError
    | ProfileNameInvalidError
    | ConfigFileError;

/**
 * Which profile a command works with: `--profile`, else `$WEBINYCTL_PROFILE`, else the current one.
 * With none of them, the person has to log in first.
 */
export interface IProfileSelector {
    select(explicit: string | undefined): Promise<Result<Profile, SelectError>>;
}

export const ProfileSelector = createAbstraction<IProfileSelector>("Ctl/ProfileSelector");

export namespace ProfileSelector {
    export type Interface = IProfileSelector;
    export type Error = SelectError;
}
