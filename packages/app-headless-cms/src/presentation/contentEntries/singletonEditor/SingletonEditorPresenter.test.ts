/**
 * @vitest-environment jsdom
 */
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { RouterRepository } from "@webiny/app/features/router/abstractions.js";
import type { CmsContentEntry } from "~/types.js";
import type { CmsModel } from "~/types.js";
import { Routes } from "~/routes.js";
import { EntryNotFoundError } from "~/domain/contentEntry/errors.js";
import { GetLatestSingletonEntryUseCase } from "~/features/contentEntry/singletonEditor/getLatest/abstractions.js";
import { SingletonEditorPresenter as Abstraction } from "./abstractions.js";
import { SingletonEditorPresenter } from "./SingletonEditorPresenter.js";

const MODEL = { modelId: "settings", fields: [{ id: "f1" }] } as unknown as CmsModel;
const EMPTY_MODEL = { modelId: "settings", fields: [] } as unknown as CmsModel;
const ENTRY = { id: "entry-1#0001" } as unknown as CmsContentEntry;

type FetchResult = Awaited<GetLatestSingletonEntryUseCase.Return>;

function setup(result: FetchResult = Result.ok(ENTRY)) {
    const container = new Container();
    const execute = vi.fn(async (): GetLatestSingletonEntryUseCase.Return => result);
    const replaceRoute = vi.fn();

    container.registerInstance(RouterRepository, {
        replaceRoute
    } as unknown as RouterRepository.Interface);
    container.registerInstance(GetLatestSingletonEntryUseCase, { execute });
    container.register(SingletonEditorPresenter).inSingletonScope();

    return { presenter: container.resolve(Abstraction), execute, replaceRoute };
}

function createDeferred() {
    let resolve!: (value: FetchResult) => void;
    const promise = new Promise<FetchResult>(res => {
        resolve = res;
    });
    return { promise, resolve };
}

describe("SingletonEditorPresenter", () => {
    it("assumes fields before init so the loader shows", () => {
        const { presenter } = setup();

        expect(presenter.vm.hasFields).toBe(true);
    });

    it("assumes fields again after dispose", async () => {
        const { presenter } = setup();
        await presenter.init(EMPTY_MODEL, undefined);

        presenter.dispose();

        expect(presenter.vm.hasFields).toBe(true);
    });

    it("exposes the error message when the API can't be reached", async () => {
        const { presenter, replaceRoute } = setup(
            Result.fail(new DomainError({ message: "Network error: Network down" }))
        );

        await presenter.init(MODEL, undefined);

        expect(presenter.vm.error).toBe("Network error: Network down");
        expect(presenter.vm.loading).toBe(false);
        expect(replaceRoute).not.toHaveBeenCalled();
    });

    it("ignores a failure from a stale fetch", async () => {
        const { presenter } = setup(
            Result.fail(new DomainError({ message: "Network error: Network down" }))
        );

        const first = presenter.init(MODEL, undefined);
        await presenter.init(MODEL, "x#0002");
        await first;

        expect(presenter.vm.error).toBeNull();
        expect(presenter.vm.entryId).toBe("x#0002");
    });

    it("reports no fields and does not fetch", async () => {
        const { presenter, execute } = setup();

        await presenter.init(EMPTY_MODEL, undefined);

        expect(presenter.vm.hasFields).toBe(false);
        expect(execute).not.toHaveBeenCalled();
    });

    it("uses the route entry id without fetching", async () => {
        const { presenter, execute } = setup();

        await presenter.init(MODEL, "route-id#0001");

        expect(presenter.vm.entryId).toBe("route-id#0001");
        expect(execute).not.toHaveBeenCalled();
    });

    it("fetches the latest entry and replaces the route when there is no route id", async () => {
        const { presenter, execute, replaceRoute } = setup();

        await presenter.init(MODEL, undefined);

        expect(execute).toHaveBeenCalledWith(MODEL);
        expect(replaceRoute).toHaveBeenCalledWith(Routes.ContentEntries.List, {
            modelId: "settings",
            id: ENTRY.id
        });
        expect(presenter.vm.entryId).toBe(ENTRY.id);
        expect(presenter.vm.loading).toBe(false);
    });

    it("exposes the error message when the fetch fails", async () => {
        const { presenter, replaceRoute } = setup(
            Result.fail(
                new DomainError({
                    code: "Cms/Entry/NotAuthorized",
                    message: "Not authorized!"
                })
            )
        );

        await presenter.init(MODEL, undefined);

        expect(presenter.vm.error).toBe("Not authorized!");
        expect(presenter.vm.entryId).toBeNull();
        expect(replaceRoute).not.toHaveBeenCalled();
    });

    it("exposes the not-found message when the API returns no entry", async () => {
        const { presenter, replaceRoute } = setup(Result.fail(new EntryNotFoundError()));

        await presenter.init(MODEL, undefined);

        expect(presenter.vm.error).toBe("Entry was not found!");
        expect(presenter.vm.entryId).toBeNull();
        expect(replaceRoute).not.toHaveBeenCalled();
    });

    it("updates the entry id when init runs again with a new route id", async () => {
        const { presenter } = setup();

        await presenter.init(MODEL, "a#0001");
        await presenter.init(MODEL, "a#0002");

        expect(presenter.vm.entryId).toBe("a#0002");
    });

    it("is loading while the fetch is pending", async () => {
        const { presenter, execute } = setup();
        execute.mockImplementation(() => new Promise(() => {}));

        void presenter.init(MODEL, undefined);

        expect(presenter.vm.loading).toBe(true);
    });

    it("ignores a stale fetch when init runs again while pending", async () => {
        const { presenter, execute, replaceRoute } = setup();
        const deferred = createDeferred();
        execute.mockImplementation(() => deferred.promise);

        const first = presenter.init(MODEL, undefined);
        await presenter.init(MODEL, "x#0002");
        deferred.resolve(Result.ok(ENTRY));
        await first;

        expect(presenter.vm.entryId).toBe("x#0002");
        expect(presenter.vm.loading).toBe(false);
        expect(replaceRoute).not.toHaveBeenCalled();
    });

    it("ignores a late fetch after dispose", async () => {
        const { presenter, execute, replaceRoute } = setup();
        const deferred = createDeferred();
        execute.mockImplementation(() => deferred.promise);

        const pending = presenter.init(MODEL, undefined);
        presenter.dispose();
        deferred.resolve(Result.ok(ENTRY));
        await pending;

        expect(presenter.vm.entryId).toBeNull();
        expect(replaceRoute).not.toHaveBeenCalled();
    });
});
