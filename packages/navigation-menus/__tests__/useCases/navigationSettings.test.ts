import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { createCacheKey } from "@webiny/utils";
import { GetModelRepository } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { GetLatestRevisionByEntryIdRepository } from "@webiny/api-headless-cms/features/contentEntry/GetLatestRevisionByEntryId/index.js";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { NAVIGATION_SETTINGS_MODEL_ID } from "~/api/domain/constants.js";
import { ENTRY_NOT_FOUND_CODE } from "~/api/domain/constants.js";
import { NavigationSettingsHash } from "~/api/domain/NavigationSettingsHash.js";
import { GetNavigationSettingsUseCase } from "~/api/features/GetNavigationSettings/abstractions/index.js";
import { NavigationSettingsAfterUpdateEventHandler } from "~/api/features/UpdateNavigationSettings/abstractions/index.js";
import { UpdateNavigationSettingsUseCase } from "~/api/features/UpdateNavigationSettings/abstractions/index.js";
import type { NavigationSettingsAfterUpdatePayload } from "~/api/features/UpdateNavigationSettings/abstractions/index.js";
import type { NavigationMenuValidationIssue } from "~/api/domain/errors.js";
import type { NavigationSettingsValues } from "~/api/domain/settings.js";
import type { NavigationMenuValidationError } from "~/api/domain/errors.js";

const setup = async (params?: Parameters<typeof useHandler>[0]) => {
    const { container } = await useHandler(params).handle();
    return {
        container,
        get: container.resolve(GetNavigationSettingsUseCase),
        update: container.resolve(UpdateNavigationSettingsUseCase)
    };
};

interface ValidationErrorData {
    issues: NavigationMenuValidationIssue[];
}

interface ValidationErrorLike {
    data: ValidationErrorData;
}

const issuesOf = (error: unknown): NavigationMenuValidationIssue[] => {
    const validationError = error as ValidationErrorLike;
    return validationError.data.issues;
};

const hashOf = async (get: GetNavigationSettingsUseCase.Interface): Promise<string> => {
    return (await get.execute()).value!.hash;
};

describe("NavigationSettingsHash", () => {
    it("ignores key order and reacts to value changes", () => {
        const a = NavigationSettingsHash.from({ global: { a: 1, b: 2 }, languages: {} }).toString();
        const b = NavigationSettingsHash.from({ languages: {}, global: { b: 2, a: 1 } }).toString();
        expect(a).toBe(b);
        expect(
            NavigationSettingsHash.from({ global: { a: 1, b: 3 }, languages: {} }).toString()
        ).not.toBe(a);
        expect(
            NavigationSettingsHash.from({
                global: { a: 1, b: 2 },
                languages: { de: {} }
            }).toString()
        ).not.toBe(a);
    });
});

describe("NavigationSettings", () => {
    it("reads empty settings on a fresh tenant without writing", async () => {
        const { container, get } = await setup();
        const result = await get.execute();
        expect(result.isOk()).toBe(true);
        expect(result.value!.settings).toEqual({ global: {}, languages: {} });
        expect(result.value!.hash).toBe(
            NavigationSettingsHash.from({ global: {}, languages: {} }).toString()
        );

        const model = (
            await container.resolve(GetModelRepository).execute(NAVIGATION_SETTINGS_MODEL_ID)
        ).value!;
        const entry = await container
            .resolve(GetLatestRevisionByEntryIdRepository)
            .execute(model, { id: `${createCacheKey(model.modelId)}#0001` });
        expect(entry.isFail()).toBe(true);
        expect(entry.error!.code).toBe(ENTRY_NOT_FOUND_CODE);
    });

    it("rejects a stale hash and keeps the first change", async () => {
        const { get, update } = await setup();
        const hash = await hashOf(get);

        const a = await update.execute({ hash, languages: { de: { baseUrl: "https://a.de" } } });
        expect(a.isOk()).toBe(true);

        const b = await update.execute({ hash, languages: { fr: { baseUrl: "https://a.fr" } } });
        expect(b.isFail()).toBe(true);
        expect(b.error!.code).toBe("NavigationMenus/Settings/Stale");

        const stored = (await get.execute()).value!;
        expect(stored.settings).toEqual({
            global: {},
            languages: { de: { baseUrl: "https://a.de" } }
        });

        const retry = await update.execute({
            hash: stored.hash,
            languages: { fr: { baseUrl: "https://a.fr" } }
        });
        expect(retry.isOk()).toBe(true);
        expect((await get.execute()).value!.settings.languages).toEqual({
            de: { baseUrl: "https://a.de" },
            fr: { baseUrl: "https://a.fr" }
        });
    });

    it("stores, replaces and removes settings, returning the next hash", async () => {
        const { get, update } = await setup();

        const first = await update.execute({
            hash: await hashOf(get),
            global: { baseUrl: "https://a.com" },
            languages: { de: { baseUrl: "https://a.de" }, fr: { trailingSlash: "add" } }
        });
        expect(first.isOk()).toBe(true);
        const loaded = (await get.execute()).value!;
        expect(loaded.settings).toEqual({
            global: { baseUrl: "https://a.com" },
            languages: { de: { baseUrl: "https://a.de" }, fr: { trailingSlash: "add" } }
        });
        expect(first.value!.settings).toEqual(loaded.settings);
        expect(first.value!.hash).toBe(loaded.hash);

        const second = await update.execute({ hash: loaded.hash, languages: { de: null } });
        expect(second.isOk()).toBe(true);
        const afterRemove = (await get.execute()).value!;
        expect(afterRemove.settings).toEqual({
            global: { baseUrl: "https://a.com" },
            languages: { fr: { trailingSlash: "add" } }
        });
        expect(second.value!.hash).toBe(afterRemove.hash);

        const third = await update.execute({ hash: afterRemove.hash, global: null });
        expect(third.isOk()).toBe(true);
        const afterClear = (await get.execute()).value!;
        expect(afterClear.settings.global).toEqual({});
        expect(third.value!.hash).toBe(afterClear.hash);
    });

    it("rejects invalid values with the key path and stores nothing", async () => {
        const { get, update } = await setup();
        const before = (await get.execute()).value!;

        const result = await update.execute({
            hash: before.hash,
            global: { baseUrl: "ftp://a" }
        });
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/ValidationError");
        const error = result.error as NavigationMenuValidationError;
        const issues = error.data.issues;
        expect(issues.map(issue => issue.path)).toEqual(["global.baseUrl"]);

        expect((await get.execute()).value).toEqual(before);
    });

    it("publishes the after update event with the original settings", async () => {
        const received: NavigationSettingsAfterUpdatePayload[] = [];
        class Handler implements NavigationSettingsAfterUpdateEventHandler.Interface {
            async handle(event: NavigationSettingsAfterUpdateEventHandler.Event) {
                received.push(event.payload);
            }
        }
        const HandlerImpl = NavigationSettingsAfterUpdateEventHandler.createImplementation({
            implementation: Handler,
            dependencies: []
        });
        const { get, update } = await setup({
            register: container => container.register(HandlerImpl)
        });

        const first = await update.execute({
            hash: await hashOf(get),
            global: { baseUrl: "https://a.com" }
        });
        expect(first.isOk()).toBe(true);
        const second = await update.execute({
            hash: first.value!.hash,
            global: { baseUrl: "https://b.com" }
        });
        expect(second.isOk()).toBe(true);

        expect(received).toEqual([
            {
                settings: first.value!.settings,
                original: { global: {}, languages: {} }
            },
            {
                settings: second.value!.settings,
                original: first.value!.settings
            }
        ]);
    });

    it("skips the write and the event on a no-op update", async () => {
        const received: NavigationSettingsAfterUpdatePayload[] = [];
        class Handler implements NavigationSettingsAfterUpdateEventHandler.Interface {
            async handle(event: NavigationSettingsAfterUpdateEventHandler.Event) {
                received.push(event.payload);
            }
        }
        const HandlerImpl = NavigationSettingsAfterUpdateEventHandler.createImplementation({
            implementation: Handler,
            dependencies: []
        });
        const { container, get, update } = await setup({
            register: container => container.register(HandlerImpl)
        });

        const emptyHash = await hashOf(get);
        const nothing = await update.execute({ hash: emptyHash, global: {} });
        expect(nothing.isOk()).toBe(true);
        expect(nothing.value).toEqual({
            settings: { global: {}, languages: {} },
            hash: emptyHash,
            warnings: []
        });
        expect(received).toEqual([]);
        const model = (
            await container.resolve(GetModelRepository).execute(NAVIGATION_SETTINGS_MODEL_ID)
        ).value!;
        const entry = await container
            .resolve(GetLatestRevisionByEntryIdRepository)
            .execute(model, { id: `${createCacheKey(model.modelId)}#0001` });
        expect(entry.isFail()).toBe(true);

        const written = await update.execute({
            hash: emptyHash,
            global: { baseUrl: "https://a.com" },
            languages: { de: { trailingSlash: "add" } }
        });
        expect(written.isOk()).toBe(true);
        expect(received).toHaveLength(1);

        const omitted = await update.execute({ hash: written.value!.hash });
        expect(omitted.isOk()).toBe(true);
        expect(omitted.value!.hash).toBe(written.value!.hash);
        expect(omitted.value!.warnings).toEqual([]);

        const identical = await update.execute({
            hash: written.value!.hash,
            global: { baseUrl: "https://a.com" },
            languages: { de: { trailingSlash: "add" } }
        });
        expect(identical.isOk()).toBe(true);
        expect(identical.value!.settings).toEqual(written.value!.settings);
        expect(identical.value!.hash).toBe(written.value!.hash);
        expect(received).toHaveLength(1);
        expect(await hashOf(get)).toBe(written.value!.hash);
    });

    it("rejects more than 100 languages in total", async () => {
        const { get, update } = await setup();
        const firstBatch: Record<string, NavigationSettingsValues> = {};
        for (let index = 0; index < 60; index++) {
            firstBatch[`a${index}`] = { trailingSlash: "add" };
        }
        const first = await update.execute({ hash: await hashOf(get), languages: firstBatch });
        expect(first.isOk()).toBe(true);

        const secondBatch: Record<string, NavigationSettingsValues> = {};
        for (let index = 0; index < 41; index++) {
            secondBatch[`b${index}`] = { trailingSlash: "add" };
        }
        const second = await update.execute({ hash: first.value!.hash, languages: secondBatch });
        expect(second.isFail()).toBe(true);
        expect(second.error!.code).toBe("NavigationMenus/Menu/ValidationError");
        expect(issuesOf(second.error)).toEqual([
            {
                path: "languages",
                code: "tooManyLanguages",
                message: "At most 100 languages can have settings."
            }
        ]);
        expect(await hashOf(get)).toBe(first.value!.hash);
    });

    it("rejects more than 500 settings in one map", async () => {
        const { get, update } = await setup();
        const values: NavigationSettingsValues = {};
        for (let index = 0; index < 501; index++) {
            values[`k${index}`] = index;
        }
        const hash = await hashOf(get);

        const global = await update.execute({ hash, global: values });
        expect(global.isFail()).toBe(true);
        expect(issuesOf(global.error)).toEqual([
            {
                path: "global",
                code: "tooManySettings",
                message: "At most 500 settings per level."
            }
        ]);

        const language = await update.execute({ hash, languages: { de: values } });
        expect(language.isFail()).toBe(true);
        expect(issuesOf(language.error)).toEqual([
            {
                path: "languages.de",
                code: "tooManySettings",
                message: "At most 500 settings per level."
            }
        ]);
    });

    it("checks permissions", async () => {
        const menuOnly: SecurityPermission[] = [{ name: "navigationMenus.menu", rwd: "rwd" }];
        const none = await setup({ permissions: menuOnly });
        const hash = NavigationSettingsHash.from({ global: {}, languages: {} }).toString();
        const getResult = await none.get.execute();
        expect(getResult.isFail()).toBe(true);
        expect(getResult.error!.code).toBe("NavigationMenus/Menu/NotAuthorized");
        const updateResult = await none.update.execute({ hash, global: {} });
        expect(updateResult.error!.code).toBe("NavigationMenus/Menu/NotAuthorized");

        const readOnly = await setup({
            permissions: [{ name: "navigationMenus.settings", rwd: "r" }]
        });
        expect((await readOnly.get.execute()).isOk()).toBe(true);
        const denied = await readOnly.update.execute({ hash, global: {} });
        expect(denied.isFail()).toBe(true);
        expect(denied.error!.code).toBe("NavigationMenus/Menu/NotAuthorized");
    });
});
