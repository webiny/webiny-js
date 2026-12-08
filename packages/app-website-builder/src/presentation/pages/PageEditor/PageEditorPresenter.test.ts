import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { GetSettingsUseCase } from "~/features/settings/getSettings/abstractions/index.js";
import { GetPageUseCase } from "~/features/pages/getPage/abstractions.js";
import { GetPageLayoutUseCase } from "~/features/layouts/getPageLayout/abstractions.js";
import { ListGlobalComponentsUseCase } from "~/features/globals/listGlobalComponents/abstractions.js";
import { LayoutNotFoundError } from "~/domain/Layout/errors.js";
import { PageGlobalComponentsPresenter } from "./GlobalComponents/abstractions.js";
import { PageEditorPresenter } from "./abstractions.js";
import { PageEditorPresenterRegistration } from "./PageEditorPresenter.js";

const cachedLayout = {
    id: "site#0001",
    entryId: "site",
    properties: { title: "Site" },
    elements: {},
    bindings: {}
};

const createPage = (): any => ({
    id: "page#0001",
    version: 1,
    status: "draft",
    location: { folderId: "root" },
    properties: { title: "Page", layout: "site", language: "en" },
    metadata: {},
    elements: {},
    bindings: {},
    // The layout the page was cached with.
    layout: cachedLayout
});

const createPresenter = (
    getPageLayout: GetPageLayoutUseCase.Interface,
    listGlobalComponents: any = { execute: async () => Result.ok([]) }
) => {
    const prepare = vi.fn((page: any, _records: any) => page);
    const container = new Container();
    container.registerInstance(GetSettingsUseCase, {
        execute: async () => Result.ok({})
    } as any);
    container.registerInstance(GetPageUseCase, {
        execute: async () => Result.ok(createPage())
    } as any);
    container.registerInstance(GetPageLayoutUseCase, getPageLayout);
    container.registerInstance(ListGlobalComponentsUseCase, listGlobalComponents);
    container.registerInstance(PageGlobalComponentsPresenter, { prepare } as any);
    container.register(PageEditorPresenterRegistration);
    return { presenter: container.resolve(PageEditorPresenter), prepare };
};

describe("PageEditorPresenter", () => {
    it("opens a page whose layout isn't published without a layout, and without an error", async () => {
        const { presenter } = createPresenter({
            execute: async (layoutId: string) => Result.fail(new LayoutNotFoundError(layoutId))
        });

        await presenter.load("page#0001");

        expect(presenter.vm.error).toBeNull();
        expect(presenter.vm.page?.id).toBe("page#0001");
        expect(presenter.vm.page?.layout).toBeNull();
    });

    it("opens a page with the layout it came with when the layout can't be loaded", async () => {
        const { presenter } = createPresenter({
            execute: async () => Result.fail(new DomainError({ message: "Network error." }))
        });

        await presenter.load("page#0001");

        expect(presenter.vm.error).toBeNull();
        expect(presenter.vm.page?.layout).toEqual(cachedLayout);
    });

    it("opens a page with its published layout", async () => {
        const published = { ...cachedLayout, id: "site#0002", extra: true };
        const { presenter } = createPresenter({
            execute: async () => Result.ok(published as any)
        });

        await presenter.load("page#0001");

        expect(presenter.vm.page?.layout).toEqual({
            id: "site#0002",
            entryId: "site",
            properties: { title: "Site" },
            elements: {},
            bindings: {}
        });
    });

    it("opens a page with no global component records when listing them fails", async () => {
        const { presenter, prepare } = createPresenter(
            { execute: async () => Result.ok(cachedLayout as any) },
            { execute: async () => Result.fail(new DomainError({ message: "Network error." })) }
        );

        await presenter.load("page#0001");

        // `null` records: the page opens with the globals' defaults, and they can't be saved.
        expect(prepare).toHaveBeenCalledWith(expect.anything(), null);
        expect(presenter.vm.error).toBeNull();
    });
});
