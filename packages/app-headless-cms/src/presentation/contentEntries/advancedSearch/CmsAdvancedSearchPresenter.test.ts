import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Operation } from "@webiny/app-aco/components/AdvancedSearch/domain/index.js";
import type { FilterDTO } from "@webiny/app-aco/components/AdvancedSearch/domain/index.js";
import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ListUsersWhoCanReadEntriesUseCase } from "~/features/contentEntry/listUsersWhoCanReadEntries/abstractions.js";
import { ContentEntriesPresenter } from "~/presentation/contentEntries/list/abstractions.js";
import { CmsAdvancedSearchPresenter as Abstraction } from "./abstractions.js";
import { CmsAdvancedSearchPresenter } from "./CmsAdvancedSearchPresenter.js";

const READERS: ListUsersWhoCanReadEntriesUseCase.Reader[] = [
    { id: "user-1", displayName: "Adam Jones" },
    { id: "user-2", displayName: "Beth Smith" },
    { id: "user-3", displayName: "user-3" }
];

const createFilter = (operation: Operation, value: string): FilterDTO => {
    return {
        id: "filter-1",
        name: "Filter",
        operation,
        groups: [
            {
                operation: Operation.AND,
                filters: [{ field: "title", condition: "_contains", value }]
            }
        ]
    };
};

const createPresenter = () => {
    const listReaders = vi.fn(
        async (
            _modelId: string
        ): Promise<Result<ListUsersWhoCanReadEntriesUseCase.Reader[], GatewayError>> =>
            Result.ok(READERS)
    );
    const set = vi.fn();
    const clear = vi.fn();
    const contentEntries = {
        vm: { model: { modelId: "class", fields: [] } },
        list: { actions: { filter: { set, clear } } }
    };

    const container = new Container();
    container.registerInstance(ListUsersWhoCanReadEntriesUseCase, { execute: listReaders });
    const contentEntriesInstance = contentEntries as unknown as ContentEntriesPresenter.Interface;
    container.registerInstance(ContentEntriesPresenter, contentEntriesInstance);
    container.register(CmsAdvancedSearchPresenter).inSingletonScope();

    return { presenter: container.resolve(Abstraction), contentEntries, listReaders, set, clear };
};

describe("CmsAdvancedSearchPresenter", () => {
    it("lists the users who can read the current model's entries as authors", async () => {
        const { presenter, listReaders } = createPresenter();

        await presenter.loadAuthors();

        expect(listReaders).toHaveBeenCalledWith("class");
        expect(presenter.vm.authors).toEqual(READERS);
    });

    it("offers no authors of the previous model after the model changes", async () => {
        const { presenter, contentEntries, listReaders } = createPresenter();
        await presenter.loadAuthors();

        contentEntries.vm.model = { modelId: "student", fields: [] };
        expect(presenter.vm.authors).toEqual([]);

        listReaders.mockResolvedValueOnce(Result.ok([{ id: "user-2", displayName: "Beth Smith" }]));
        await presenter.loadAuthors();

        expect(listReaders).toHaveBeenLastCalledWith("student");
        expect(presenter.vm.authors).toEqual([{ id: "user-2", displayName: "Beth Smith" }]);
    });

    it("offers the Author field before the authors load, and fills it once they do", async () => {
        const { presenter } = createPresenter();
        const authorValues = () =>
            presenter.vm.fields.find(field => field.id === "createdBy")?.predefinedValues?.values;

        expect(authorValues()).toEqual([]);

        await presenter.loadAuthors();

        expect(authorValues()).toHaveLength(3);
    });

    it("asks again on every load, so a failed request is retried", async () => {
        const { presenter, listReaders } = createPresenter();
        listReaders.mockResolvedValueOnce(
            Result.fail(new GatewayError({ message: "Network error" }))
        );

        await presenter.loadAuthors();
        expect(presenter.vm.authors).toEqual([]);

        await presenter.loadAuthors();
        expect(listReaders).toHaveBeenCalledTimes(2);
        expect(presenter.vm.authors).toHaveLength(3);
    });

    it("keeps the result of the newest load when an older one fails later", async () => {
        const { presenter, listReaders } = createPresenter();
        type Load = Result<typeof READERS, GatewayError>;
        let failOlderLoad: (result: Load) => void = () => {};
        const olderLoad = new Promise<Load>(resolve => {
            failOlderLoad = resolve;
        });
        listReaders.mockReturnValueOnce(olderLoad);

        const older = presenter.loadAuthors();
        await presenter.loadAuthors();
        failOlderLoad(Result.fail(new GatewayError({ message: "Network error" })));
        await older;

        expect(presenter.vm.authors).toHaveLength(3);
    });

    it("keeps the last authors when a load fails", async () => {
        const { presenter, listReaders } = createPresenter();
        await presenter.loadAuthors();

        listReaders.mockResolvedValueOnce(
            Result.fail(new GatewayError({ message: "Network error" }))
        );
        await presenter.loadAuthors();

        expect(presenter.vm.authors).toEqual(READERS);
    });

    it("offers a model's authors again at once when the list switches back to it", async () => {
        const { presenter, contentEntries, listReaders } = createPresenter();
        await presenter.loadAuthors();

        contentEntries.vm.model = { modelId: "student", fields: [] };
        listReaders.mockResolvedValueOnce(Result.ok([{ id: "user-2", displayName: "Beth Smith" }]));
        await presenter.loadAuthors();

        contentEntries.vm.model = { modelId: "class", fields: [] };
        expect(presenter.vm.authors).toEqual(READERS);
    });

    it("never offers a late answer for one model on another", async () => {
        const { presenter, contentEntries, listReaders } = createPresenter();
        type Load = Result<typeof READERS, GatewayError>;
        let answerClassLoad: (result: Load) => void = () => {};
        const classLoad = new Promise<Load>(resolve => {
            answerClassLoad = resolve;
        });
        listReaders.mockReturnValueOnce(classLoad);
        const older = presenter.loadAuthors();

        contentEntries.vm.model = { modelId: "student", fields: [] };
        listReaders.mockResolvedValueOnce(Result.ok([{ id: "user-2", displayName: "Beth Smith" }]));
        await presenter.loadAuthors();
        answerClassLoad(Result.ok(READERS));
        await older;

        expect(presenter.vm.authors).toEqual([{ id: "user-2", displayName: "Beth Smith" }]);
        contentEntries.vm.model = { modelId: "class", fields: [] };
        expect(presenter.vm.authors).toEqual(READERS);
    });

    it("clears the keys of the previous filter that the new filter does not have", () => {
        const { presenter, set, clear } = createPresenter();

        presenter.applyFilter(createFilter(Operation.AND, "rope"));
        expect(set).toHaveBeenCalledWith("AND", expect.any(Array));

        presenter.applyFilter(createFilter(Operation.OR, "climbing"));
        expect(clear).toHaveBeenCalledWith("AND");
        expect(set).toHaveBeenLastCalledWith("OR", expect.any(Array));
    });

    it("clears only its own keys when the filter is removed", () => {
        const { presenter, clear } = createPresenter();

        presenter.applyFilter(createFilter(Operation.AND, "rope"));
        presenter.clearFilter();

        expect(clear.mock.calls).toEqual([["AND"]]);
    });
});
