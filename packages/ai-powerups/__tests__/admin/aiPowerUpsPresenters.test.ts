// @vitest-environment jsdom
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { FormModelFactory } from "@webiny/app-admin";
import { RevisionsListPresenter } from "@webiny/app-headless-cms/exports/admin/cms/entry/editor.js";
import { GetSettingsUseCase } from "~/admin/features/settings/getSettings/abstractions.js";
import { UpdateSettingsUseCase } from "~/admin/features/settings/updateSettings/abstractions.js";
import { CompareEntryRevisionsUseCase } from "~/admin/features/compareEntryRevisions/abstractions.js";
import type { IAiPowerUpsSettings } from "~/admin/features/settings/shared/abstractions.js";
import { AiPowerUpsSettingsPresenter as PresenterAbstraction } from "~/admin/presentation/AiPowerUpsSettings/abstractions.js";
import { AiPowerUpsSettingsPresenter } from "~/admin/presentation/AiPowerUpsSettings/AiPowerUpsSettingsPresenter.js";
import { CmsCompareEntryRevisionsPresentationFeature } from "~/admin/presentation/CmsCompareEntryRevisions/feature.js";

const settings = {} as IAiPowerUpsSettings;

/*
 * A form stand-in: the presenter only builds it, fills it and submits it. No settings groups are
 * registered, so nothing else reads it.
 */
const createFakeFormFactory = () => {
    return {
        create: () => {
            let data: unknown = {};
            return {
                vm: {},
                setData: (value: unknown) => {
                    data = value;
                },
                getData: () => data,
                submit: async () => data
            };
        }
    } as unknown as FormModelFactory.Interface;
};

const createSettingsPresenter = (
    getSettings: GetSettingsUseCase.Interface["execute"],
    updateSettings: UpdateSettingsUseCase.Interface["execute"]
) => {
    const container = new Container();
    container.registerInstance(FormModelFactory, createFakeFormFactory());
    container.registerInstance(GetSettingsUseCase, { execute: getSettings });
    container.registerInstance(UpdateSettingsUseCase, { execute: updateSettings });
    container.register(AiPowerUpsSettingsPresenter);
    return container.resolve(PresenterAbstraction);
};

describe("AiPowerUpsSettingsPresenter", () => {
    it("shows the API's message when the settings fail to load", async () => {
        const presenter = createSettingsPresenter(
            async () =>
                Result.fail(
                    new DomainError({
                        code: "Security/Identity/NotAuthorized",
                        message: "Not authorized!"
                    })
                ),
            async () => Result.ok(settings)
        );

        await presenter.init();

        expect(presenter.vm.loading).toBe(false);
        expect(presenter.vm.form).toBeNull();
        expect(presenter.vm.errors).toEqual(["Not authorized!"]);
    });

    it("lists each invalid field's message when the API rejects the settings", async () => {
        const presenter = createSettingsPresenter(
            async () => Result.ok(settings),
            async () =>
                Result.fail(
                    new DomainError({
                        code: "AiPowerUps/Settings/ValidationError",
                        message: "Validation failed.",
                        data: {
                            invalidFields: {
                                "connections.presets.0.apiKey": {
                                    code: "too_small",
                                    message: "Key is required."
                                }
                            }
                        }
                    })
                )
        );
        await presenter.init();

        const saved = await presenter.save();

        expect(saved).toBe(false);
        expect(presenter.vm.saving).toBe(false);
        expect(presenter.vm.errors).toEqual(["Key is required."]);
    });

    it("shows the API's message when saving fails for another reason", async () => {
        const presenter = createSettingsPresenter(
            async () => Result.ok(settings),
            async () => Result.fail(new DomainError({ message: "Network error: Failed to fetch" }))
        );
        await presenter.init();

        const saved = await presenter.save();

        expect(saved).toBe(false);
        expect(presenter.vm.errors).toEqual(["Network error: Failed to fetch"]);
    });

    it("saves", async () => {
        const presenter = createSettingsPresenter(
            async () => Result.ok(settings),
            async () => Result.ok(settings)
        );
        await presenter.init();

        expect(await presenter.save()).toBe(true);
        expect(presenter.vm.errors).toEqual([]);
    });
});

describe("CmsCompareEntryRevisionsPresenter", () => {
    const createComparePresenter = (execute: CompareEntryRevisionsUseCase.Interface["execute"]) => {
        const container = new Container();
        container.registerInstance(RevisionsListPresenter, {
            vm: { revisions: [] }
        } as unknown as RevisionsListPresenter.Interface);
        container.registerInstance(CompareEntryRevisionsUseCase, { execute });
        CmsCompareEntryRevisionsPresentationFeature.register(container);
        return CmsCompareEntryRevisionsPresentationFeature.resolve(container).presenter;
    };

    it("shows the API's message when the comparison fails", async () => {
        const presenter = createComparePresenter(async () =>
            Result.fail(
                new DomainError({
                    code: "AiPowerUps/RevisionComparison/Failed",
                    message: "Revision not found."
                })
            )
        );
        presenter.toggleRevision("a#0001");
        presenter.toggleRevision("a#0002");

        await presenter.compare("article");

        expect(presenter.vm.comparing).toBe(false);
        expect(presenter.vm.dialogVisible).toBe(true);
        expect(presenter.vm.error).toBe("Revision not found.");
        expect(presenter.vm.result).toBeNull();
    });

    it("shows the comparison", async () => {
        const comparison = { html: "<p>diff</p>", summary: "One change." };
        const presenter = createComparePresenter(async () => Result.ok(comparison));
        presenter.toggleRevision("a#0001");
        presenter.toggleRevision("a#0002");

        await presenter.compare("article");

        expect(presenter.vm.comparing).toBe(false);
        expect(presenter.vm.error).toBeNull();
        expect(presenter.vm.result).toEqual(comparison);
    });
});
