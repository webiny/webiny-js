import { Result } from "@webiny/feature/api";
import { EventPublisher } from "@webiny/api-core/features/eventPublisher/index.js";
import { UpdateNavigationSettingsRepository } from "./abstractions/index.js";
import { UpdateNavigationSettingsUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { MAX_SETTINGS_LANGUAGES } from "./schema.js";
import { UpdateNavigationSettingsInputSchema } from "./schema.js";
import { NavigationSettingsAfterUpdateEvent } from "./events.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { GetNavigationSettingsRepository } from "~/api/features/GetNavigationSettings/abstractions/index.js";
import { SettingsValidator } from "~/api/features/SettingsValidator/abstractions.js";
import type { SettingsValidatorMap } from "~/api/features/SettingsValidator/abstractions.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { NavigationMenuValidationError } from "~/api/domain/errors.js";
import { NavigationSettingsStaleError } from "~/api/domain/errors.js";
import type { NavigationMenuValidationIssue } from "~/api/domain/errors.js";
import { NavigationSettingsHash } from "~/api/domain/NavigationSettingsHash.js";
import type { NavigationSettings } from "~/api/domain/NavigationSettings.js";
import { SettingsInput } from "~/api/domain/SettingsInput.js";
import { MAX_SETTINGS_KEYS } from "~/api/domain/settings.js";
import { MAX_SETTINGS_KEYS_MESSAGE } from "~/api/domain/settings.js";
import type { NavigationSettingsValues } from "~/api/domain/settings.js";
import type { NavigationSettingsWarning } from "~/api/domain/settings.js";

class UpdateNavigationSettingsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly getSettings: GetNavigationSettingsRepository.Interface,
        private readonly validator: SettingsValidator.Interface,
        private readonly repository: UpdateNavigationSettingsRepository.Interface,
        private readonly eventPublisher: EventPublisher.Interface
    ) {}

    async execute(
        input: UseCaseAbstraction.Input
    ): Promise<Result<UseCaseAbstraction.Result, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canEdit("settings"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        const parsed = UpdateNavigationSettingsInputSchema.safeParse(input);
        if (!parsed.success) {
            return Result.fail(new NavigationMenuValidationError(parsed.error));
        }
        const { hash } = parsed.data;

        const currentResult = await this.getSettings.execute();
        if (currentResult.isFail()) {
            return Result.fail(currentResult.error);
        }
        const current = currentResult.value;

        if (NavigationSettingsHash.from(current).toString() !== hash) {
            return Result.fail(new NavigationSettingsStaleError());
        }

        let global: NavigationSettingsValues = current.global;
        const languages: Record<string, NavigationSettingsValues> = { ...current.languages };
        const maps: SettingsValidatorMap[] = [];

        if (parsed.data.global !== undefined) {
            if (parsed.data.global === null) {
                global = {};
            } else {
                global = SettingsInput.withoutNulls(parsed.data.global);
                maps.push({
                    ref: "global",
                    level: "global",
                    values: global,
                    previous: current.global
                });
            }
        }

        const inputLanguages = parsed.data.languages ?? {};
        for (const code of Object.keys(inputLanguages)) {
            const values = inputLanguages[code];
            if (values === null) {
                delete languages[code];
                continue;
            }
            const dropped = SettingsInput.withoutNulls(values);
            languages[code] = dropped;
            maps.push({
                ref: `languages.${code}`,
                level: "language",
                language: code,
                values: dropped,
                previous: Object.hasOwn(current.languages, code) ? current.languages[code] : {}
            });
        }

        const next: NavigationSettings = { global, languages };
        if (NavigationSettingsHash.from(next).toString() === hash) {
            // Nothing changed: no write, no event.
            return Result.ok({ settings: current, hash, warnings: [] });
        }

        const limitIssues: NavigationMenuValidationIssue[] = [];
        if (Object.keys(languages).length > MAX_SETTINGS_LANGUAGES) {
            limitIssues.push({
                path: "languages",
                code: "tooManyLanguages",
                message: `At most ${MAX_SETTINGS_LANGUAGES} languages can have settings.`
            });
        }
        if (Object.keys(global).length > MAX_SETTINGS_KEYS) {
            limitIssues.push({
                path: "global",
                code: "tooManySettings",
                message: MAX_SETTINGS_KEYS_MESSAGE
            });
        }
        for (const code of Object.keys(languages)) {
            if (Object.keys(languages[code]).length > MAX_SETTINGS_KEYS) {
                limitIssues.push({
                    path: `languages.${code}`,
                    code: "tooManySettings",
                    message: MAX_SETTINGS_KEYS_MESSAGE
                });
            }
        }
        if (limitIssues.length > 0) {
            return Result.fail(new NavigationMenuValidationError(limitIssues));
        }

        const validation = await this.validator.execute(maps);
        if (validation.issues.length > 0) {
            const issues: NavigationMenuValidationIssue[] = validation.issues.map(issue => ({
                path: `${issue.ref}.${issue.key}`,
                code: issue.code,
                message: issue.message
            }));
            return Result.fail(new NavigationMenuValidationError(issues));
        }

        const warnings: NavigationSettingsWarning[] = validation.warnings.map(warning => {
            const map = maps.find(item => item.ref === warning.ref);
            return {
                level: map?.level ?? "global",
                language: map?.language,
                key: warning.key,
                code: warning.code,
                message: warning.message
            };
        });

        const writeResult = await this.repository.execute(next);
        if (writeResult.isFail()) {
            return Result.fail(writeResult.error);
        }
        const settings = writeResult.value;

        await this.eventPublisher.publish(
            new NavigationSettingsAfterUpdateEvent({ settings, original: current })
        );

        return Result.ok({
            settings,
            hash: NavigationSettingsHash.from(settings).toString(),
            warnings
        });
    }
}

export const UpdateNavigationSettingsUseCase = UseCaseAbstraction.createImplementation({
    implementation: UpdateNavigationSettingsUseCaseImpl,
    dependencies: [
        NavigationMenuPermissions,
        GetNavigationSettingsRepository,
        SettingsValidator,
        UpdateNavigationSettingsRepository,
        EventPublisher
    ]
});
