// @vitest-environment jsdom
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { beforeEach } from "vitest";
import type { Mock } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { ListLanguagesUseCase } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { LanguageDto } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { SettingsFieldConfig } from "~/admin/config/types.js";
import { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import { NavigationMenuValidationError } from "~/admin/domain/errors.js";
import { NavigationSettingsStaleError } from "~/admin/domain/errors.js";
import type { NavigationMenuValidationIssue } from "~/admin/domain/errors.js";
import type { CodeChanges } from "~/admin/domain/settings/CodeChanges.js";
import type { NavigationSettingsState } from "~/admin/domain/settings/NavigationSettingsState.js";
import type { SettingsWarning } from "~/admin/domain/settings/SettingsWarning.js";
import { GetCodeChangesUseCase } from "~/admin/features/GetCodeChanges/abstractions.js";
import { LoadNavigationSettingsUseCase } from "~/admin/features/LoadNavigationSettings/abstractions.js";
import { NavigationMenuPermissions } from "~/admin/features/NavigationMenuPermissions/abstractions.js";
import { RebuildAllMenusUseCase } from "~/admin/features/RebuildAllMenus/abstractions.js";
import { SettingKeySegments } from "~/admin/features/SettingKeySegments/abstractions.js";
import { UpdateNavigationSettingsUseCase } from "~/admin/features/UpdateNavigationSettings/abstractions.js";
import type { SettingRowVm } from "../Settings/SettingRowVm.js";
import type { SettingsSectionVm } from "../Settings/SettingsSectionVm.js";
import { NavigationSettingsPresenter as Abstraction } from "./abstractions.js";
import type { INavigationSettingsPresenter } from "./abstractions.js";
import type { SettingsNotifier } from "./abstractions.js";
import { NavigationSettingsPresenter } from "./NavigationSettingsPresenter.js";

interface IModelOption {
    value: string;
    label: string;
}

interface INotifierMocks {
    success: Mock;
    error: Mock;
}

interface ISetupOptions {
    state?: NavigationSettingsState;
    languages?: LanguageDto[] | null;
    canEdit?: boolean;
    loadFails?: boolean;
    codeChangesFail?: boolean;
    codeChanges?: CodeChanges;
    segmentsFail?: boolean;
    models?: IModelOption[];
    scope?: string | null;
}

interface IScopeShape {
    id: string;
    label: string;
    setCount: number;
}

const LANGUAGES: LanguageDto[] = [
    { id: "1", code: "en", name: "English" },
    { id: "2", code: "de", name: "German" }
];

const CODE_CHANGES: CodeChanges = {
    builtMenus: 3,
    outdatedMenus: 1,
    changes: [{ part: "settings", names: ["baseUrl"] }],
    truncated: false
};

const createState = (): NavigationSettingsState => ({
    settings: {
        global: { baseUrl: "https://example.com", "unknown.key": 1 },
        languages: {
            de: { trailingSlash: "add", "other.key": "x" },
            it: { baseUrl: "https://it.example.com" }
        }
    },
    hash: "hash-1",
    fields: [
        { key: "baseUrl", label: "Base URL", group: "General", description: null },
        { key: "trailingSlash", label: "Trailing slash", group: "General", description: null },
        {
            key: "cms.models.*.entryUrlTemplate",
            label: "Entry URL",
            group: "CMS",
            description: null
        }
    ]
});

const issue = (path: string, message = `Bad ${path}`): NavigationMenuValidationIssue => ({
    path,
    code: "invalid",
    message
});

const shapeScopes = (presenter: INavigationSettingsPresenter): IScopeShape[] =>
    presenter.vm.scopes.map(scope => ({
        id: scope.id,
        label: scope.label,
        setCount: scope.setCount
    }));

const findRow = (presenter: INavigationSettingsPresenter, key: string): SettingRowVm => {
    for (const section of presenter.vm.sections) {
        const plain = section.rows.find(row => row.key === key);
        if (plain) {
            return plain;
        }
        for (const group of section.segmentGroups) {
            for (const item of group.items) {
                const found = item.rows.find(row => row.key === key);
                if (found) {
                    return found;
                }
            }
        }
    }
    throw new Error(`No row ${key}`);
};

const ARTICLE = "CMS:cms.models:article";
const PAGE = "CMS:cms.models:page";
const AUTHOR = "CMS:cms.models:author";
const DEFAULTS = "CMS:defaults";
const ARTICLE_ENTRY = "cms.models.article.entryUrlTemplate";
const PAGE_ENTRY = "cms.models.page.entryUrlTemplate";
const MODELS = [
    { value: "page", label: "Page" },
    { value: "article", label: "Article" },
    { value: "author", label: "Author" }
];

const cmsSection = (presenter: INavigationSettingsPresenter): SettingsSectionVm => {
    const section = presenter.vm.sections.find(item => item.title === "CMS");
    if (!section) {
        throw new Error("No CMS section.");
    }
    return section;
};

const itemKeys = (presenter: INavigationSettingsPresenter): string[] =>
    cmsSection(presenter).segmentGroups.flatMap(group => group.items.map(item => item.key));

describe("NavigationSettingsPresenter", () => {
    let presenter: INavigationSettingsPresenter;
    let loadSettings: Mock;
    let updateSettings: Mock;
    let getCodeChanges: Mock;
    let rebuildAll: Mock;
    let listLanguages: Mock;
    let listUsed: Mock;
    let listUnused: Mock;
    let notifier: INotifierMocks;

    const setup = async (options: ISetupOptions = {}): Promise<void> => {
        const container = new Container();
        const state = options.state ?? createState();

        loadSettings = vi.fn(async () =>
            options.loadFails
                ? Result.fail(new DomainError({ message: "Load failed." }))
                : Result.ok(state)
        );
        container.registerInstance(LoadNavigationSettingsUseCase, {
            execute: loadSettings
        } as unknown as LoadNavigationSettingsUseCase.Interface);

        updateSettings = vi.fn(async () =>
            Result.ok({ settings: state.settings, hash: "hash-2", warnings: [] })
        );
        container.registerInstance(UpdateNavigationSettingsUseCase, {
            execute: updateSettings
        } as unknown as UpdateNavigationSettingsUseCase.Interface);

        getCodeChanges = vi.fn(async () =>
            options.codeChangesFail
                ? Result.fail(new DomainError({ message: "No code changes." }))
                : Result.ok(options.codeChanges ?? CODE_CHANGES)
        );
        container.registerInstance(GetCodeChangesUseCase, {
            execute: getCodeChanges
        } as unknown as GetCodeChangesUseCase.Interface);

        rebuildAll = vi.fn(async () => Result.ok(undefined));
        container.registerInstance(RebuildAllMenusUseCase, {
            execute: rebuildAll
        } as unknown as RebuildAllMenusUseCase.Interface);

        container.registerInstance(NavigationMenuPermissions, {
            canEdit: vi.fn(() => options.canEdit ?? true),
            canRead: vi.fn(() => true)
        } as unknown as NavigationMenuPermissions.Interface);

        listUsed = vi.fn(async () =>
            options.segmentsFail
                ? Result.fail(new DomainError({ message: "Models failed." }))
                : Result.ok(options.models ?? [{ value: "article", label: "Article" }])
        );
        listUnused = vi.fn(async () => Result.ok([]));
        container.registerInstance(SettingKeySegments, {
            prefix: "cms.models",
            label: "Per model",
            list: listUsed
        } as unknown as SettingKeySegments.Interface);
        container.registerInstance(SettingKeySegments, {
            prefix: "unused.things",
            label: "Unused",
            list: listUnused
        } as unknown as SettingKeySegments.Interface);

        const languages = options.languages === undefined ? LANGUAGES : options.languages;
        listLanguages = vi.fn(async () => Result.ok(languages));
        if (languages !== null) {
            container.registerInstance(ListLanguagesUseCase, {
                execute: listLanguages
            } as unknown as ListLanguagesUseCase.Interface);
        }

        container.register(NavigationSettingsPresenter);
        presenter = container.resolve(Abstraction);
        notifier = { success: vi.fn(), error: vi.fn() };
        presenter.setNotifier(notifier as unknown as SettingsNotifier);
        await presenter.init({ scope: options.scope ?? null });
    };

    beforeEach(async () => {
        await setup();
    });

    describe("load", () => {
        it("runs every read once and lists only the used segment provider", () => {
            expect(loadSettings).toHaveBeenCalledTimes(1);
            expect(getCodeChanges).toHaveBeenCalledTimes(1);
            expect(listLanguages).toHaveBeenCalledTimes(1);
            expect(listUsed).toHaveBeenCalledTimes(1);
            expect(listUnused).not.toHaveBeenCalled();
            expect(presenter.vm.loading).toBe(false);
        });

        it("fails the screen when the settings can't load, a failed code changes read does not", async () => {
            await setup({ loadFails: true });
            expect(presenter.vm.loadError).toBe("Load failed.");
            await setup({ codeChangesFail: true });
            expect(presenter.vm.loadError).toBeNull();
            expect(presenter.vm.sections.length).toBeGreaterThan(0);
        });

        it("lists a provider again on retry and shows its error meanwhile", async () => {
            await setup({ segmentsFail: true });
            const group = presenter.vm.sections.find(s => s.title === "CMS")?.segmentGroups[0];
            expect(group?.error).toBe("Models failed.");
            await presenter.retrySegments("cms.models");
            expect(listUsed).toHaveBeenCalledTimes(2);
            expect(listUnused).not.toHaveBeenCalled();
        });

        it("lists a provider once while its retry runs", async () => {
            await setup({ segmentsFail: true });
            listUsed.mockResolvedValue(Result.ok([{ value: "article", label: "Article" }]));
            const first = presenter.retrySegments("cms.models");
            const second = presenter.retrySegments("cms.models");
            await Promise.all([first, second]);
            expect(listUsed).toHaveBeenCalledTimes(2);
            const group = presenter.vm.sections.find(s => s.title === "CMS")?.segmentGroups[0];
            expect(group?.error).toBeNull();
        });
    });

    describe("route scope", () => {
        it("selects the scope given on init", async () => {
            await setup({ scope: "language:de" });
            expect(presenter.vm.selectedScopeId).toBe("language:de");
        });

        it("selects site-wide for an unknown scope", async () => {
            await setup({ scope: "language:xx" });
            expect(presenter.vm.selectedScopeId).toBe("global");
        });

        it("selects site-wide without a scope", () => {
            expect(presenter.vm.selectedScopeId).toBe("global");
        });
    });

    describe("trailing slash of the preview", () => {
        it("is null when no level has one", () => {
            expect(findRow(presenter, ARTICLE_ENTRY).trailingSlash).toBeNull();
        });

        it("is the site-wide draft value on the site-wide scope", () => {
            presenter.setValue("trailingSlash", "remove");
            expect(findRow(presenter, ARTICLE_ENTRY).trailingSlash).toBe("remove");
        });

        it("is the site-wide value on a language without its own", () => {
            presenter.setValue("trailingSlash", "remove");
            presenter.selectScope("language:it");
            expect(findRow(presenter, ARTICLE_ENTRY).trailingSlash).toBe("remove");
        });

        it("is the language's own value over the site-wide one", () => {
            presenter.setValue("trailingSlash", "remove");
            presenter.selectScope("language:de");
            expect(findRow(presenter, ARTICLE_ENTRY).trailingSlash).toBe("add");
        });
    });

    describe("base URL of the preview", () => {
        it("is the site-wide draft value on the site-wide scope", () => {
            expect(findRow(presenter, ARTICLE_ENTRY).baseUrl).toBe("https://example.com");
            presenter.setValue("baseUrl", "https://changed.com");
            expect(findRow(presenter, ARTICLE_ENTRY).baseUrl).toBe("https://changed.com");
        });

        it("is the site-wide value on a language without its own", () => {
            presenter.selectScope("language:de");
            expect(findRow(presenter, ARTICLE_ENTRY).baseUrl).toBe("https://example.com");
        });

        it("is the language's own value when it has one", () => {
            presenter.selectScope("language:it");
            expect(findRow(presenter, ARTICLE_ENTRY).baseUrl).toBe("https://it.example.com");
        });

        it("is null without any", async () => {
            const state = createState();
            state.settings.global = {};
            await setup({ state });
            expect(findRow(presenter, ARTICLE_ENTRY).baseUrl).toBeNull();
        });
    });

    describe("scopes", () => {
        it("lists site-wide, the languages and the stored-only codes with their set counts", () => {
            expect(shapeScopes(presenter)).toEqual([
                { id: "global", label: "Site-wide", setCount: 2 },
                { id: "language:en", label: "English", setCount: 0 },
                { id: "language:de", label: "German", setCount: 2 },
                { id: "language:it", label: "it", setCount: 1 }
            ]);
        });

        it("marks only the site-wide scope as site-wide", () => {
            expect(presenter.vm.scopes.map(scope => scope.isSiteWide)).toEqual([
                true,
                false,
                false,
                false
            ]);
        });

        it("titles the screen with the selected scope", () => {
            expect(presenter.vm.title).toBe("Navigation settings · Site-wide");
            presenter.selectScope("language:de");
            expect(presenter.vm.selectedScopeId).toBe("language:de");
            expect(presenter.vm.title).toBe("Navigation settings · German");
        });

        it("shows only the stored codes without the languages feature", async () => {
            await setup({ languages: null });
            expect(shapeScopes(presenter).map(scope => scope.id)).toEqual([
                "global",
                "language:de",
                "language:it"
            ]);
        });
    });

    describe("rows", () => {
        it("lets a language inherit from site-wide", () => {
            presenter.selectScope("language:en");
            const row = findRow(presenter, "baseUrl");
            expect(row.set).toBe(false);
            expect(row.inheritedValue).toBe("https://example.com");
            expect(row.source).toEqual({ text: "From site-wide", variant: "neutral-light" });
        });

        it("copies the inherited value on setOwn", () => {
            presenter.selectScope("language:en");
            presenter.setOwn("baseUrl");
            expect(findRow(presenter, "baseUrl").value).toBe("https://example.com");
            expect(findRow(presenter, "baseUrl").set).toBe(true);
        });

        it("writes the registration's empty value when nothing is inherited", () => {
            presenter.setRegistrations([{ key: "trailingSlash", emptyValue: "leave" }]);
            presenter.selectScope("language:en");
            presenter.setOwn("trailingSlash");
            expect(findRow(presenter, "trailingSlash").value).toBe("leave");
        });

        it("writes an empty string without a registration or an inherited value", () => {
            presenter.selectScope("language:en");
            presenter.setOwn("trailingSlash");
            expect(findRow(presenter, "trailingSlash").value).toBe("");
        });

        it("removes the key on reset", () => {
            presenter.selectScope("language:de");
            presenter.reset("trailingSlash");
            expect(findRow(presenter, "trailingSlash").set).toBe(false);
        });

        it("removes an emptied site-wide value and keeps an empty language value", () => {
            presenter.setValue("baseUrl", "");
            expect(findRow(presenter, "baseUrl").set).toBe(true);
            expect(findRow(presenter, "baseUrl").value).toBeUndefined();
            presenter.selectScope("language:it");
            presenter.setValue("baseUrl", "");
            expect(findRow(presenter, "baseUrl").set).toBe(true);
            expect(findRow(presenter, "baseUrl").value).toBe("");
        });

        it("resolves the input and the context from the registrations", () => {
            const input = () => null;
            const configs: SettingsFieldConfig[] = [
                {
                    key: "cms.models.*.entryUrlTemplate",
                    input,
                    previewContext: ({ settingKey }) => ({ modelId: settingKey })
                }
            ];
            presenter.setRegistrations(configs);
            expect(presenter.inputFor("cms.models.article.entryUrlTemplate")).toBe(input);
            expect(presenter.contextFor("cms.models.article.entryUrlTemplate")).toEqual({
                modelId: "cms.models.article.entryUrlTemplate"
            });
            expect(presenter.contextFor("baseUrl")).toBeNull();
        });

        it("tells the columns of a registration", () => {
            presenter.setRegistrations([{ key: "cms.models.*.entryUrlTemplate", columns: "half" }]);
            expect(presenter.columnsFor("cms.models.article.entryUrlTemplate")).toBe("half");
            expect(presenter.columnsFor("baseUrl")).toBeNull();
        });

        it("ranks the cascade keys of a registration", () => {
            presenter.setRegistrations([
                {
                    key: "cms.models.*.entryUrlTemplate",
                    cascadeKeys: ({ settingKey }) => [settingKey, "cms.entryUrlTemplate"]
                }
            ]);
            presenter.setValue("cms.entryUrlTemplate", "/default");
            presenter.selectScope("language:en");
            const row = findRow(presenter, "cms.models.article.entryUrlTemplate");
            expect(row.set).toBe(false);
            expect(row.inheritedValue).toBe("/default");
        });

        it("copies the scope's own default on setOwn of a per-model row", () => {
            presenter.setRegistrations([
                {
                    key: "cms.models.*.entryUrlTemplate",
                    cascadeKeys: ({ settingKey }) => [settingKey, "cms.entryUrlTemplate"]
                }
            ]);
            presenter.setValue("cms.models.article.entryUrlTemplate", "/blog/{slug}");
            presenter.selectScope("language:de");
            presenter.setValue("cms.entryUrlTemplate", "/de/{slug}");
            const key = "cms.models.article.entryUrlTemplate";
            expect(findRow(presenter, key).inheritedValue).toBe("/de/{slug}");
            presenter.setOwn(key);
            expect(findRow(presenter, key).set).toBe(true);
            expect(findRow(presenter, key).value).toBe("/de/{slug}");
        });
    });

    describe("base URL warning", () => {
        it("follows the working site-wide base URL", async () => {
            expect(presenter.vm.baseUrlMissing).toBe(false);
            presenter.setValue("baseUrl", "");
            expect(presenter.vm.baseUrlMissing).toBe(true);
            presenter.setValue("baseUrl", "https://new.example.com");
            expect(presenter.vm.baseUrlMissing).toBe(false);
        });

        it("is on while the stored map has no base URL", async () => {
            const state = createState();
            state.settings.global = {};
            await setup({ state });
            expect(presenter.vm.baseUrlMissing).toBe(true);
        });
    });

    describe("save", () => {
        it("is clean until something changes and cancel restores it", () => {
            expect(presenter.vm.dirty).toBe(false);
            presenter.setValue("baseUrl", "https://changed.example.com");
            expect(presenter.vm.dirty).toBe(true);
            presenter.cancel();
            expect(presenter.vm.dirty).toBe(false);
            expect(findRow(presenter, "baseUrl").value).toBe("https://example.com");
        });

        it("sends only the changed maps and keeps the unknown keys as loaded", async () => {
            presenter.setValue("baseUrl", "https://changed.example.com");
            presenter.selectScope("language:en");
            presenter.setOwn("baseUrl");
            await presenter.save();
            expect(updateSettings).toHaveBeenCalledWith({
                hash: "hash-1",
                global: { baseUrl: "https://changed.example.com", "unknown.key": 1 },
                languages: { en: { baseUrl: "https://changed.example.com" } }
            });
        });

        it("leaves an untouched site-wide map out", async () => {
            presenter.selectScope("language:de");
            presenter.setValue("trailingSlash", "remove");
            await presenter.save();
            expect(updateSettings).toHaveBeenCalledWith({
                hash: "hash-1",
                languages: { de: { trailingSlash: "remove", "other.key": "x" } }
            });
        });

        it("sends null for an emptied language", async () => {
            presenter.selectScope("language:it");
            presenter.reset("baseUrl");
            await presenter.save();
            expect(updateSettings).toHaveBeenCalledWith({
                hash: "hash-1",
                languages: { it: null }
            });
        });

        it("adopts the result: clean, new hash, a toast", async () => {
            presenter.setValue("baseUrl", "https://changed.example.com");
            await presenter.save();
            expect(presenter.vm.dirty).toBe(false);
            expect(presenter.vm.saving).toBe(false);
            expect(notifier.success).toHaveBeenCalledWith(
                "Settings saved. Menus rebuild in the background."
            );
            presenter.setValue("baseUrl", "https://again.example.com");
            await presenter.save();
            expect(updateSettings).toHaveBeenLastCalledWith(
                expect.objectContaining({ hash: "hash-2" })
            );
        });

        it("does not send anything when clean", async () => {
            await presenter.save();
            expect(updateSettings).not.toHaveBeenCalled();
        });

        it("puts keyed issues on the scope and the row and the rest above the form", async () => {
            updateSettings.mockResolvedValueOnce(
                Result.fail(
                    new NavigationMenuValidationError("Invalid.", [
                        issue("global.baseUrl", "Not a URL."),
                        issue("languages.de.trailingSlash", "Not an option."),
                        issue("global"),
                        issue("languages"),
                        issue("languages.de"),
                        issue("somewhere.else")
                    ])
                )
            );
            presenter.setValue("baseUrl", "nope");
            await presenter.save();
            expect(presenter.vm.dirty).toBe(true);
            expect(findRow(presenter, "baseUrl").error).toBe("Not a URL.");
            expect(presenter.vm.scopes.map(scope => scope.errorCount)).toEqual([1, 0, 1, 0]);
            expect(presenter.vm.generalErrors).toEqual([
                "Bad global",
                "Bad languages",
                "Bad languages.de",
                "Bad somewhere.else"
            ]);
            presenter.selectScope("language:de");
            expect(findRow(presenter, "trailingSlash").error).toBe("Not an option.");
        });

        it("clears a row's error and its scope's Errors tag on setValue, setOwn and reset", async () => {
            updateSettings.mockResolvedValueOnce(
                Result.fail(
                    new NavigationMenuValidationError("Invalid.", [
                        issue("global.baseUrl", "Not a URL."),
                        issue("languages.de.trailingSlash", "Not an option."),
                        issue("languages.de.baseUrl", "Not a URL either.")
                    ])
                )
            );
            presenter.setValue("baseUrl", "nope");
            await presenter.save();

            presenter.setValue("baseUrl", "https://fixed.example.com");
            expect(findRow(presenter, "baseUrl").error).toBeNull();
            expect(presenter.vm.scopes.map(scope => scope.errorCount)).toEqual([0, 0, 2, 0]);

            presenter.selectScope("language:de");
            presenter.reset("trailingSlash");
            expect(findRow(presenter, "trailingSlash").error).toBeNull();
            expect(presenter.vm.scopes[2].errorCount).toBe(1);
            presenter.setOwn("baseUrl");
            expect(findRow(presenter, "baseUrl").error).toBeNull();
            expect(presenter.vm.scopes[2].errorCount).toBe(0);
        });

        it("selects site-wide when the selected stored-only language is emptied and saved", async () => {
            updateSettings.mockResolvedValueOnce(
                Result.ok({
                    settings: {
                        global: { baseUrl: "https://example.com", "unknown.key": 1 },
                        languages: { de: { trailingSlash: "add", "other.key": "x" } }
                    },
                    hash: "hash-2",
                    warnings: []
                })
            );
            presenter.selectScope("language:it");
            presenter.reset("baseUrl");
            await presenter.save();
            expect(presenter.vm.scopes.map(scope => scope.id)).not.toContain("language:it");
            expect(presenter.vm.selectedScopeId).toBe("global");
            expect(presenter.vm.title).toBe("Navigation settings · Site-wide");
        });

        it("shows warnings under their row until the key changes", async () => {
            const warning: SettingsWarning = {
                level: "global",
                language: null,
                nodeId: null,
                key: "baseUrl",
                code: "relative",
                message: "Looks relative."
            };
            updateSettings.mockResolvedValueOnce(
                Result.ok({
                    settings: { global: { baseUrl: "x" }, languages: {} },
                    hash: "hash-2",
                    warnings: [warning]
                })
            );
            presenter.setValue("baseUrl", "x");
            await presenter.save();
            expect(findRow(presenter, "baseUrl").warnings).toEqual(["Looks relative."]);
            presenter.setValue("baseUrl", "https://fixed.example.com");
            expect(findRow(presenter, "baseUrl").warnings).toEqual([]);
        });

        it("opens the stale dialog and changes nothing until reload", async () => {
            updateSettings.mockResolvedValueOnce(Result.fail(new NavigationSettingsStaleError()));
            presenter.setValue("baseUrl", "https://mine.example.com");
            await presenter.save();
            expect(presenter.vm.dialog).toBe("stale");
            expect(presenter.vm.dirty).toBe(true);
            expect(findRow(presenter, "baseUrl").value).toBe("https://mine.example.com");

            await presenter.reloadAfterStale();
            expect(loadSettings).toHaveBeenCalledTimes(2);
            expect(presenter.vm.dialog).toBeNull();
            expect(presenter.vm.dirty).toBe(false);
            expect(findRow(presenter, "baseUrl").value).toBe("https://example.com");
        });

        it("closes the stale dialog with the edits kept", async () => {
            updateSettings.mockResolvedValueOnce(Result.fail(new NavigationSettingsStaleError()));
            presenter.setValue("baseUrl", "https://mine.example.com");
            await presenter.save();
            presenter.closeDialog();
            expect(presenter.vm.dialog).toBeNull();
            expect(presenter.vm.dirty).toBe(true);
        });

        it("tells the user about any other failure", async () => {
            updateSettings.mockResolvedValueOnce(
                Result.fail(new NavigationMenuNotAuthorizedError())
            );
            presenter.setValue("baseUrl", "https://mine.example.com");
            await presenter.save();
            expect(notifier.error).toHaveBeenCalled();
            expect(presenter.vm.dirty).toBe(true);
        });
    });

    describe("focusing a setting", () => {
        it("asks the view to focus the key, on site-wide, until it reports back", () => {
            presenter.selectScope("language:de");
            expect(presenter.vm.focusKey).toBeNull();
            presenter.focusSetting("baseUrl");
            expect(presenter.vm.focusKey).toBe("baseUrl");
            expect(presenter.vm.selectedScopeId).toBe("global");
            presenter.focusDone();
            expect(presenter.vm.focusKey).toBeNull();
        });

        it("drops an unfocused key when the scope changes", () => {
            presenter.focusSetting("baseUrl");
            presenter.selectScope("language:de");
            expect(presenter.vm.focusKey).toBeNull();
        });

        it("drops an unfocused key on a reload", async () => {
            presenter.focusSetting("baseUrl");
            await presenter.reloadAfterStale();
            expect(presenter.vm.focusKey).toBeNull();
        });
    });

    describe("code changes and rebuild all", () => {
        it("builds the banner while menus are outdated", () => {
            expect(presenter.vm.codeChanges).toEqual({
                title: "Code changed since the last build",
                lines: ["Settings", "1 of 3 menus were built with older code."],
                note: null,
                actionText: "Rebuild all 1 menus",
                pending: false
            });
            expect(presenter.vm.rebuildAllDisabledReason).toBeNull();
        });

        it("has no banner when no menu is outdated or the read failed", async () => {
            await setup({ codeChanges: { ...CODE_CHANGES, outdatedMenus: 0 } });
            expect(presenter.vm.codeChanges).toBeNull();
            await setup({ codeChangesFail: true });
            expect(presenter.vm.codeChanges).toBeNull();
        });

        it("starts the rebuild once, toasts and disables both buttons", async () => {
            await presenter.rebuildAll();
            expect(rebuildAll).toHaveBeenCalledTimes(1);
            expect(notifier.success).toHaveBeenCalledWith("Rebuild started.");
            expect(presenter.vm.rebuildAllDisabledReason).toBe("A rebuild was started.");
            await presenter.rebuildAll();
            expect(rebuildAll).toHaveBeenCalledTimes(1);
        });

        it("disables with the reason while the request runs and sends no second request", async () => {
            let finish: (value: Result<undefined, DomainError>) => void = () => undefined;
            rebuildAll.mockImplementationOnce(
                () => new Promise<Result<undefined, DomainError>>(resolve => (finish = resolve))
            );
            const first = presenter.rebuildAll();
            expect(presenter.vm.rebuildAllDisabledReason).toBeNull();
            expect(presenter.vm.codeChanges?.pending).toBe(true);
            expect(presenter.vm.codeChanges?.actionText).toBe("Starting the rebuild…");
            await presenter.rebuildAll();
            expect(rebuildAll).toHaveBeenCalledTimes(1);
            finish(Result.ok(undefined));
            await first;
            expect(presenter.vm.codeChanges?.pending).toBe(false);
            expect(presenter.vm.rebuildAllDisabledReason).toBe("A rebuild was started.");
        });

        it("enables the buttons again when the request fails", async () => {
            let finish: (value: Result<undefined, DomainError>) => void = () => undefined;
            rebuildAll.mockImplementationOnce(
                () => new Promise<Result<undefined, DomainError>>(resolve => (finish = resolve))
            );
            const pending = presenter.rebuildAll();
            expect(presenter.vm.codeChanges?.pending).toBe(true);
            finish(Result.fail(new DomainError({ message: "Nope." })));
            await pending;
            expect(presenter.vm.rebuildAllDisabledReason).toBeNull();
            expect(presenter.vm.codeChanges?.pending).toBe(false);
            expect(presenter.vm.codeChanges?.actionText).not.toBe("Starting the rebuild…");
        });

        it("shows the failure and stays enabled", async () => {
            rebuildAll.mockResolvedValueOnce(Result.fail(new DomainError({ message: "Nope." })));
            await presenter.rebuildAll();
            expect(notifier.error).toHaveBeenCalledWith("Nope.");
            expect(presenter.vm.rebuildAllDisabledReason).toBeNull();
        });

        it("does nothing without edit permission", async () => {
            await setup({ canEdit: false });
            await presenter.rebuildAll();
            expect(rebuildAll).not.toHaveBeenCalled();
        });
    });

    describe("segment items", () => {
        beforeEach(async () => {
            const state = createState();
            state.settings.global[ARTICLE_ENTRY] = "/a";
            state.settings.global[PAGE_ENTRY] = "/p";
            await setup({ state, models: MODELS });
        });

        it("starts with every item closed, sorted by label", () => {
            expect(presenter.vm.openSegmentItem).toBeNull();
            expect(presenter.vm.segmentFilter).toBe("all");
            expect(presenter.vm.segmentSearch).toBe("");
            expect(itemKeys(presenter)).toEqual([ARTICLE, AUTHOR, PAGE]);
            expect(cmsSection(presenter).defaults?.key).toBe(DEFAULTS);
        });

        it("opens one item and closes the other keeping its edits", () => {
            presenter.openSegmentItem(ARTICLE);
            presenter.setValue(ARTICLE_ENTRY, "/changed");
            presenter.openSegmentItem(PAGE);
            expect(presenter.vm.openSegmentItem).toBe(PAGE);
            expect(findRow(presenter, ARTICLE_ENTRY).value).toBe("/changed");
        });

        it("closes the open item on a click on its trigger and keeps the edits", () => {
            presenter.openSegmentItem(ARTICLE);
            presenter.setValue(ARTICLE_ENTRY, "/changed");
            presenter.openSegmentItem(ARTICLE);
            expect(presenter.vm.openSegmentItem).toBeNull();
            expect(findRow(presenter, ARTICLE_ENTRY).value).toBe("/changed");
        });

        it("keeps the edits on done", () => {
            presenter.openSegmentItem(ARTICLE);
            presenter.setValue(ARTICLE_ENTRY, "/changed");
            presenter.doneSegmentItem();
            expect(presenter.vm.openSegmentItem).toBeNull();
            expect(findRow(presenter, ARTICLE_ENTRY).value).toBe("/changed");
        });

        it("describes the open item as Unsaved changes after a change, the summary after Cancel", () => {
            const item = (key: string) =>
                cmsSection(presenter)
                    .segmentGroups.flatMap(group => group.items)
                    .find(entry => entry.key === key);
            presenter.openSegmentItem(ARTICLE);
            expect(item(ARTICLE)?.summary.description).toBe("Entry URL /a");
            presenter.setValue(PAGE_ENTRY, "/other");
            expect(item(ARTICLE)?.summary.description).toBe("Entry URL /a");
            presenter.setValue(ARTICLE_ENTRY, "/changed");
            expect(item(ARTICLE)?.summary.description).toBe("Unsaved changes");
            expect(item(PAGE)?.summary.description).toBe("Entry URL /other");
            presenter.cancelSegmentItem();
            expect(item(ARTICLE)?.summary.description).toBe("Entry URL /a");
        });

        it("restores only the open item's keys on cancel", () => {
            presenter.openSegmentItem(ARTICLE);
            presenter.setValue(ARTICLE_ENTRY, "/changed");
            presenter.setValue(PAGE_ENTRY, "/other");
            presenter.cancelSegmentItem();
            expect(presenter.vm.openSegmentItem).toBeNull();
            expect(findRow(presenter, ARTICLE_ENTRY).value).toBe("/a");
            expect(findRow(presenter, PAGE_ENTRY).value).toBe("/other");
        });

        it("removes a key that was absent when the item opened on cancel", () => {
            presenter.openSegmentItem(AUTHOR);
            presenter.setValue("cms.models.author.entryUrlTemplate", "/x");
            presenter.cancelSegmentItem();
            expect(presenter.vm.dirty).toBe(false);
            expect(presenter.vm.scopes[0].setCount).toBe(4);
        });

        it("removes this scope's values on use defaults and clears the row notes", async () => {
            updateSettings.mockResolvedValueOnce(
                Result.fail(
                    new NavigationMenuValidationError("Invalid.", [
                        issue(`global.${ARTICLE_ENTRY}`, "Bad.")
                    ])
                )
            );
            presenter.setValue(ARTICLE_ENTRY, "/changed");
            await presenter.save();
            expect(presenter.vm.openSegmentItem).toBe(ARTICLE);
            presenter.useDefaultsForSegmentItem();
            expect(presenter.vm.openSegmentItem).toBeNull();
            expect(presenter.vm.scopes[0].setCount).toBe(3);
            expect(findRow(presenter, ARTICLE_ENTRY).error).toBeNull();
            expect(findRow(presenter, PAGE_ENTRY).value).toBe("/p");
        });

        it("closes on a scope change", () => {
            presenter.openSegmentItem(ARTICLE);
            presenter.selectScope("language:de");
            expect(presenter.vm.openSegmentItem).toBeNull();
        });

        it("keeps the item open when the same scope is selected again", () => {
            presenter.openSegmentItem(ARTICLE);
            presenter.selectScope("global");
            expect(presenter.vm.openSegmentItem).toBe(ARTICLE);
        });

        it("closes on a stale reload", async () => {
            presenter.openSegmentItem(ARTICLE);
            await presenter.reloadAfterStale();
            expect(presenter.vm.openSegmentItem).toBeNull();
        });

        it("closes on the page cancel", () => {
            presenter.openSegmentItem(ARTICLE);
            presenter.setValue(ARTICLE_ENTRY, "/changed");
            presenter.cancel();
            expect(presenter.vm.openSegmentItem).toBeNull();
            expect(findRow(presenter, ARTICLE_ENTRY).value).toBe("/a");
        });

        it("closes on a successful save and cancel afterwards restores nothing", async () => {
            presenter.openSegmentItem(ARTICLE);
            presenter.setValue(ARTICLE_ENTRY, "/changed");
            await presenter.save();
            expect(presenter.vm.openSegmentItem).toBeNull();
            presenter.cancelSegmentItem();
            expect(presenter.vm.dirty).toBe(false);
        });

        it("filters the items and always shows Defaults", () => {
            presenter.setSegmentFilter("own");
            expect(presenter.vm.segmentFilter).toBe("own");
            expect(itemKeys(presenter)).toEqual([ARTICLE, PAGE]);
            expect(cmsSection(presenter).defaults?.key).toBe(DEFAULTS);
            expect(cmsSection(presenter).segmentTotal).toBe(3);
        });

        it("searches the labels", () => {
            presenter.setSegmentSearch("AUT");
            expect(presenter.vm.segmentSearch).toBe("AUT");
            expect(itemKeys(presenter)).toEqual([AUTHOR]);
        });

        it("keeps the open item visible while its error clears on typing", async () => {
            updateSettings.mockResolvedValueOnce(
                Result.fail(
                    new NavigationMenuValidationError("Invalid.", [
                        issue(`global.${ARTICLE_ENTRY}`, "Bad.")
                    ])
                )
            );
            presenter.setValue(ARTICLE_ENTRY, "/changed");
            await presenter.save();
            presenter.setSegmentFilter("problems");
            expect(itemKeys(presenter)).toEqual([ARTICLE]);
            presenter.setValue(ARTICLE_ENTRY, "/fixed");
            expect(presenter.vm.openSegmentItem).toBe(ARTICLE);
            expect(itemKeys(presenter)).toEqual([ARTICLE]);
        });

        it("opens the first item with an error after a failed save", async () => {
            updateSettings.mockResolvedValueOnce(
                Result.fail(
                    new NavigationMenuValidationError("Invalid.", [
                        issue(`global.${PAGE_ENTRY}`, "Bad page."),
                        issue("global.cms.models.author.entryUrlTemplate", "Bad author.")
                    ])
                )
            );
            presenter.setValue(PAGE_ENTRY, "/changed");
            await presenter.save();
            expect(presenter.vm.openSegmentItem).toBe(AUTHOR);
        });

        it("keeps an open item with an error open with its snapshot after a failed save", async () => {
            updateSettings.mockResolvedValueOnce(
                Result.fail(
                    new NavigationMenuValidationError("Invalid.", [
                        issue(`global.${PAGE_ENTRY}`, "Bad page."),
                        issue(`global.${ARTICLE_ENTRY}`, "Bad article.")
                    ])
                )
            );
            presenter.openSegmentItem(PAGE);
            presenter.setValue(PAGE_ENTRY, "/changed");
            await presenter.save();
            expect(presenter.vm.openSegmentItem).toBe(PAGE);
            presenter.cancelSegmentItem();
            expect(findRow(presenter, PAGE_ENTRY).value).toBe("/p");
        });

        it("clears the error of a key that cancel restores to another value", async () => {
            updateSettings.mockResolvedValueOnce(
                Result.fail(
                    new NavigationMenuValidationError("Invalid.", [
                        issue(`global.${PAGE_ENTRY}`, "Bad page.")
                    ])
                )
            );
            presenter.openSegmentItem(PAGE);
            presenter.setValue(PAGE_ENTRY, "/changed");
            await presenter.save();
            expect(findRow(presenter, PAGE_ENTRY).error).toBe("Bad page.");
            presenter.cancelSegmentItem();
            expect(findRow(presenter, PAGE_ENTRY).value).toBe("/p");
            expect(findRow(presenter, PAGE_ENTRY).error).toBeNull();
        });

        it("keeps the error of a key that cancel restores to the same value", async () => {
            updateSettings.mockResolvedValueOnce(
                Result.fail(
                    new NavigationMenuValidationError("Invalid.", [
                        issue(`global.${PAGE_ENTRY}`, "Bad page.")
                    ])
                )
            );
            presenter.setValue(PAGE_ENTRY, "/changed");
            await presenter.save();
            expect(presenter.vm.openSegmentItem).toBe(PAGE);
            presenter.cancelSegmentItem();
            expect(findRow(presenter, PAGE_ENTRY).value).toBe("/changed");
            expect(findRow(presenter, PAGE_ENTRY).error).toBe("Bad page.");
        });

        it("replaces an open item without an error after a failed save", async () => {
            updateSettings.mockResolvedValueOnce(
                Result.fail(
                    new NavigationMenuValidationError("Invalid.", [
                        issue(`global.${PAGE_ENTRY}`, "Bad page.")
                    ])
                )
            );
            presenter.openSegmentItem(ARTICLE);
            presenter.setValue(PAGE_ENTRY, "/changed");
            await presenter.save();
            expect(presenter.vm.openSegmentItem).toBe(PAGE);
        });

        it("opens nothing after a failed save without an item error", async () => {
            updateSettings.mockResolvedValueOnce(
                Result.fail(
                    new NavigationMenuValidationError("Invalid.", [issue("global.baseUrl", "Bad.")])
                )
            );
            presenter.openSegmentItem(ARTICLE);
            presenter.setValue("baseUrl", "nope");
            await presenter.save();
            expect(presenter.vm.openSegmentItem).toBeNull();
        });

        it("closes on cancel and keeps the item open on use defaults without an editable draft", async () => {
            const state = createState();
            state.settings.global[ARTICLE_ENTRY] = "/a";
            await setup({ state, models: MODELS, canEdit: false });
            presenter.openSegmentItem(ARTICLE);
            presenter.cancelSegmentItem();
            expect(presenter.vm.openSegmentItem).toBeNull();
            presenter.openSegmentItem(ARTICLE);
            presenter.useDefaultsForSegmentItem();
            expect(presenter.vm.openSegmentItem).toBe(ARTICLE);
            expect(findRow(presenter, ARTICLE_ENTRY).value).toBe("/a");
        });
    });

    describe("without edit permission", () => {
        beforeEach(async () => {
            await setup({ canEdit: false });
        });

        it("does not read the code changes and has no banner", () => {
            expect(getCodeChanges).not.toHaveBeenCalled();
            expect(presenter.vm.codeChanges).toBeNull();
        });

        it("refuses every command and marks the rows read-only", async () => {
            expect(presenter.vm.canEdit).toBe(false);
            expect(findRow(presenter, "baseUrl").readOnly).toBe(true);
            presenter.setValue("baseUrl", "https://changed.example.com");
            presenter.selectScope("language:en");
            presenter.setOwn("baseUrl");
            presenter.reset("baseUrl");
            expect(presenter.vm.dirty).toBe(false);
            await presenter.save();
            expect(updateSettings).not.toHaveBeenCalled();
        });
    });
});
