import { makeAutoObservable } from "mobx";
import { runInAction } from "mobx";
import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { MailerSettings } from "~/admin/types.js";
import { GetSettingsRepository as RepositoryAbstraction } from "./abstractions.js";
import { GetSettingsGateway } from "./abstractions.js";

/*
 * What the API answers before anything is saved: no settings is a state of the form, not a missing
 * record, so it loads as empty settings.
 */
const UNSAVED_SETTINGS: MailerSettings = {
    host: "",
    user: "",
    from: "",
    source: null
};

class GetSettingsRepositoryImpl implements RepositoryAbstraction.Interface {
    settings: MailerSettings | null = null;

    constructor(private gateway: GetSettingsGateway.Interface) {
        makeAutoObservable(this);
    }

    async execute(): RepositoryAbstraction.Return {
        let stored: MailerSettings | null;
        try {
            stored = await this.gateway.execute();
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        const settings = stored ?? { ...UNSAVED_SETTINGS };

        runInAction(() => {
            this.settings = settings;
        });

        return Result.ok(settings);
    }

    updateSettings(settings: MailerSettings): void {
        runInAction(() => {
            this.settings = settings;
        });
    }
}

export const GetSettingsRepository = RepositoryAbstraction.createImplementation({
    implementation: GetSettingsRepositoryImpl,
    dependencies: [GetSettingsGateway]
});
