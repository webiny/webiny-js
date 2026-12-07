import { Result } from "@webiny/feature/api";
import { ProfileRepository as Abstraction } from "./abstractions.js";
import { CtlHome } from "~/features/home/abstractions.js";
import { JsonFile } from "~/features/home/JsonFile.js";
import { Profile } from "~/domain/Profile.js";
import type { StoredProfile } from "~/domain/Profile.js";
import type { ApiUrl } from "~/domain/ApiUrl.js";
import type { ConfigFileError } from "~/domain/errors.js";

interface ConfigFile {
    currentProfile: string | null;
    profiles: StoredProfile[];
}

function toConfig(json: unknown): ConfigFile {
    const config: ConfigFile = { currentProfile: null, profiles: [] };
    if (!json || typeof json !== "object") {
        return config;
    }
    if ("currentProfile" in json && typeof json.currentProfile === "string") {
        config.currentProfile = json.currentProfile;
    }
    if ("profiles" in json && Array.isArray(json.profiles)) {
        for (const item of json.profiles) {
            const profile = Profile.fromStored(item);
            if (profile) {
                config.profiles.push(profile.toStored());
            }
        }
    }
    return config;
}

class FileProfileRepository implements Abstraction.Interface {
    constructor(private home: CtlHome.Interface) {}

    async list() {
        const config = await this.read();
        if (config.isFail()) {
            return Result.fail(config.error);
        }
        const profiles: Profile[] = [];
        for (const stored of config.value.profiles) {
            const profile = Profile.fromStored(stored);
            if (profile) {
                profiles.push(profile);
            }
        }
        return Result.ok(profiles);
    }

    async names() {
        const profiles = await this.list();
        if (profiles.isFail()) {
            return [];
        }
        return profiles.value.map(profile => profile.name.toString());
    }

    async get(name: string) {
        const profiles = await this.list();
        if (profiles.isFail()) {
            return Result.fail(profiles.error);
        }
        const profile = profiles.value.find(item => item.name.toString() === name) ?? null;
        return Result.ok(profile);
    }

    async findFor(apiUrl: ApiUrl, tenant: string) {
        const profiles = await this.list();
        if (profiles.isFail()) {
            return Result.fail(profiles.error);
        }
        const profile = profiles.value.find(item => item.isFor(apiUrl, tenant)) ?? null;
        return Result.ok(profile);
    }

    async save(profile: Profile) {
        const config = await this.read();
        if (config.isFail()) {
            return Result.fail(config.error);
        }
        const name = profile.name.toString();
        const profiles = config.value.profiles.filter(item => item.name !== name);
        profiles.push(profile.toStored());
        return this.write({ ...config.value, profiles });
    }

    async remove(name: string) {
        const config = await this.read();
        if (config.isFail()) {
            return Result.fail(config.error);
        }
        const profiles = config.value.profiles.filter(item => item.name !== name);
        let currentProfile = config.value.currentProfile;
        if (currentProfile === name) {
            currentProfile = null;
        }
        return this.write({ currentProfile, profiles });
    }

    async getCurrentName() {
        const config = await this.read();
        if (config.isFail()) {
            return Result.fail(config.error);
        }
        return Result.ok(config.value.currentProfile);
    }

    async setCurrent(name: string | null) {
        const config = await this.read();
        if (config.isFail()) {
            return Result.fail(config.error);
        }
        return this.write({ ...config.value, currentProfile: name });
    }

    private async read(): Promise<Result<ConfigFile, ConfigFileError>> {
        const file = new JsonFile(this.home.configFile());
        const json = await file.read();
        if (json.isFail()) {
            return Result.fail(json.error);
        }
        return Result.ok(toConfig(json.value));
    }

    private async write(config: ConfigFile): Promise<Result<void, ConfigFileError>> {
        await this.home.ensure();
        const file = new JsonFile(this.home.configFile());
        return file.write(config);
    }
}

export const ProfileRepository = Abstraction.createImplementation({
    implementation: FileProfileRepository,
    dependencies: [CtlHome]
});
