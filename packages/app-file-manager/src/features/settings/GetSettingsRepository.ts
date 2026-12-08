import { makeAutoObservable } from "mobx";
import { runInAction } from "mobx";
import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { SettingsNotFoundError } from "~/domain/settings/errors.js";
import type { FmSettings } from "../shared/types.js";
import type { FmSettingsInput } from "../shared/types.js";
import { GetSettingsRepository as RepositoryAbstraction } from "./abstractions.js";
import { GetSettingsGateway } from "./abstractions.js";
import { SaveSettingsGateway } from "./abstractions.js";

class GetSettingsRepositoryImpl implements RepositoryAbstraction.Interface {
    settings: FmSettings | null = null;

    constructor(
        private gateway: GetSettingsGateway.Interface,
        private saveGateway: SaveSettingsGateway.Interface
    ) {
        makeAutoObservable(this);
    }

    async execute(): RepositoryAbstraction.Return {
        let settings: FmSettings | null;
        try {
            settings = await this.gateway.execute();
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        if (!settings) {
            return Result.fail(new SettingsNotFoundError());
        }

        return Result.ok(this.store(settings));
    }

    async save(data: FmSettingsInput): RepositoryAbstraction.SaveReturn {
        let settings: FmSettings | null;
        try {
            settings = await this.saveGateway.execute(data);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        if (!settings) {
            return Result.fail(new SettingsNotFoundError());
        }

        return Result.ok(this.store(settings));
    }

    private store(settings: FmSettings): FmSettings {
        runInAction(() => {
            this.settings = settings;
        });
        return settings;
    }
}

export const GetSettingsRepository = RepositoryAbstraction.createImplementation({
    implementation: GetSettingsRepositoryImpl,
    dependencies: [GetSettingsGateway, SaveSettingsGateway]
});
