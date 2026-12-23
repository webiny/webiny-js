import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { Mock } from "vitest";
import { reaction } from "mobx";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import type { CmsEntryOption } from "~/admin/domain/CmsEntryOption.js";
import { SearchEntriesUseCase } from "~/admin/features/SearchEntries/abstractions/index.js";
import { GetEntriesByIdsUseCase } from "~/admin/features/GetEntriesByIds/abstractions/index.js";
import { CmsEntryFormPresenterFeature } from "./feature.js";
import type { CmsEntryFormPresenter } from "./abstractions.js";

type EntriesResult = Result<CmsEntryOption[], DomainError>;

interface IDeferred {
    promise: Promise<EntriesResult>;
    resolve: (value: EntriesResult) => void;
}

interface ISetup {
    presenter: CmsEntryFormPresenter.Interface;
    search: ReturnType<typeof vi.fn>;
    read: ReturnType<typeof vi.fn>;
    onTargetTitle: Mock<(title: string | null) => void>;
}

const deferred = (): IDeferred => {
    let resolve: (value: EntriesResult) => void = () => undefined;
    const promise = new Promise<EntriesResult>(done => {
        resolve = done;
    });
    return { promise, resolve };
};

/** Published, with a newer draft whose title differs. */
const ABOUT: CmsEntryOption = {
    entryId: "about",
    title: "About (draft)",
    published: true,
    publishedTitle: "About"
};

/** Never published. */
const CONTACT: CmsEntryOption = {
    entryId: "contact",
    title: "Contact",
    published: false,
    publishedTitle: null
};

const setup = (): ISetup => {
    const search = vi.fn(async (): Promise<EntriesResult> => Result.ok([ABOUT, CONTACT]));
    const read = vi.fn(async (): Promise<EntriesResult> => Result.ok([ABOUT]));
    const container = new Container();
    container.registerInstance(SearchEntriesUseCase, {
        execute: search
    } as unknown as SearchEntriesUseCase.Interface);
    container.registerInstance(GetEntriesByIdsUseCase, {
        execute: read
    } as unknown as GetEntriesByIdsUseCase.Interface);
    CmsEntryFormPresenterFeature.register(container);
    const { presenter } = CmsEntryFormPresenterFeature.resolve(container);
    return {
        presenter,
        search,
        read,
        onTargetTitle: vi.fn<(title: string | null) => void>()
    };
};

/** Lets pending promise callbacks run. */
const flush = async (): Promise<void> => {
    await vi.advanceTimersByTimeAsync(0);
};

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    vi.useRealTimers();
});

describe("CmsEntryFormPresenter", () => {
    describe("search", () => {
        it("searches the model's entries 300 ms after the last keystroke", async () => {
            const { presenter, search, onTargetTitle } = setup();
            presenter.init({ modelId: "article", entryId: null, onTargetTitle });

            presenter.setSearch("a");
            expect(presenter.vm.searching).toBe(true);
            await vi.advanceTimersByTimeAsync(200);
            presenter.setSearch("ab");
            await vi.advanceTimersByTimeAsync(299);
            expect(search).not.toHaveBeenCalled();
            await vi.advanceTimersByTimeAsync(1);

            expect(search).toHaveBeenCalledTimes(1);
            expect(search).toHaveBeenCalledWith("article", "ab");
            await flush();
            expect(presenter.vm.fieldOptions.map(option => option.item)).toEqual([ABOUT, CONTACT]);
            expect(presenter.vm.searching).toBe(false);
            expect(presenter.vm.searchError).toBeNull();
        });

        it("drops a stale answer", async () => {
            const { presenter, search, onTargetTitle } = setup();
            const first = deferred();
            const second = deferred();
            search.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
            presenter.init({ modelId: "article", entryId: null, onTargetTitle });

            presenter.setSearch("ab");
            await vi.advanceTimersByTimeAsync(300);
            presenter.setSearch("con");
            await vi.advanceTimersByTimeAsync(300);
            expect(presenter.vm.searching).toBe(true);
            second.resolve(Result.ok([CONTACT]));
            await flush();
            first.resolve(Result.ok([ABOUT]));
            await flush();

            expect(presenter.vm.fieldOptions.map(option => option.item)).toEqual([CONTACT]);
            expect(presenter.vm.searching).toBe(false);
        });

        it("shows no options and the message of a failed search", async () => {
            const { presenter, search, onTargetTitle } = setup();
            presenter.init({ modelId: "article", entryId: null, onTargetTitle });
            presenter.setSearch("ab");
            await vi.advanceTimersByTimeAsync(300);
            await flush();
            expect(presenter.vm.fieldOptions.map(option => option.item)).toHaveLength(2);

            search.mockResolvedValueOnce(
                Result.fail(new DomainError({ code: "Cms/Entry/Failed", message: "No access." }))
            );
            presenter.setSearch("abc");
            await vi.advanceTimersByTimeAsync(300);
            await flush();

            expect(presenter.vm.fieldOptions.map(option => option.item)).toEqual([]);
            expect(presenter.vm.searchError).toBe("No access.");
            expect(presenter.vm.searching).toBe(false);
        });

        it("does not search without a model", async () => {
            const { presenter, search, onTargetTitle } = setup();
            presenter.init({ modelId: null, entryId: null, onTargetTitle });

            presenter.setSearch("ab");
            await vi.advanceTimersByTimeAsync(300);
            await flush();

            expect(search).not.toHaveBeenCalled();
            expect(presenter.vm.searching).toBe(false);
            expect(presenter.vm.fieldOptions.map(option => option.item)).toEqual([]);
        });

        it("makes no call after dispose", async () => {
            const { presenter, search, onTargetTitle } = setup();
            presenter.init({ modelId: "article", entryId: null, onTargetTitle });

            presenter.setSearch("ab");
            presenter.dispose();
            await vi.advanceTimersByTimeAsync(1000);

            expect(search).not.toHaveBeenCalled();
        });
    });

    describe("stored entry", () => {
        it("reports no title when no entry is stored, without a read", async () => {
            const { presenter, read, onTargetTitle } = setup();

            presenter.init({ modelId: "article", entryId: null, onTargetTitle });

            expect(presenter.vm.pickedState).toBe("none");
            expect(presenter.vm.found).toBeNull();
            expect(onTargetTitle).toHaveBeenCalledWith(null);
            expect(read).not.toHaveBeenCalled();
        });

        it("reads the stored entry back once and reports its published title", async () => {
            const { presenter, read, onTargetTitle } = setup();

            presenter.init({ modelId: "article", entryId: "about", onTargetTitle });
            expect(presenter.vm.pickedState).toBe("loading");
            await flush();
            presenter.init({ modelId: "article", entryId: "about", onTargetTitle });
            await flush();

            expect(read).toHaveBeenCalledTimes(1);
            expect(read).toHaveBeenCalledWith("article", ["about"]);
            expect(presenter.vm.pickedState).toBe("found");
            expect(presenter.vm.found).toEqual(ABOUT);
            expect(onTargetTitle).toHaveBeenCalledTimes(1);
            expect(onTargetTitle).toHaveBeenCalledWith("About");
        });

        it("reports the latest title of an entry that is not published", async () => {
            const { presenter, read, onTargetTitle } = setup();
            read.mockResolvedValueOnce(Result.ok([CONTACT]));

            presenter.init({ modelId: "article", entryId: "contact", onTargetTitle });
            await flush();

            expect(presenter.vm.found).toEqual(CONTACT);
            expect(onTargetTitle).toHaveBeenCalledWith("Contact");
        });

        it("reports no title for an untitled entry", async () => {
            const { presenter, read, onTargetTitle } = setup();
            read.mockResolvedValueOnce(Result.ok([{ ...CONTACT, title: "" }]));

            presenter.init({ modelId: "article", entryId: "contact", onTargetTitle });
            await flush();
            presenter.pick({ ...ABOUT, title: "", publishedTitle: null });

            expect(presenter.vm.pickedState).toBe("found");
            expect(onTargetTitle.mock.calls).toEqual([[null], [null]]);
        });

        it("shows an entry the read does not return as missing", async () => {
            const { presenter, read, onTargetTitle } = setup();
            read.mockResolvedValueOnce(Result.ok([CONTACT]));

            presenter.init({ modelId: "article", entryId: "gone", onTargetTitle });
            await flush();

            expect(presenter.vm.pickedState).toBe("missing");
            expect(presenter.vm.found).toBeNull();
            expect(onTargetTitle).toHaveBeenCalledWith(null);
        });

        it("shows a failed read and reports no title", async () => {
            const { presenter, read, onTargetTitle } = setup();
            read.mockResolvedValueOnce(Result.fail(new DomainError({ message: "Down." })));

            presenter.init({ modelId: "article", entryId: "about", onTargetTitle });
            await flush();

            expect(presenter.vm.pickedState).toBe("failed");
            expect(presenter.vm.found).toBeNull();
            expect(onTargetTitle).toHaveBeenCalledWith(null);
        });

        it("drops the read of an entry no longer stored", async () => {
            const { presenter, read, onTargetTitle } = setup();
            const first = deferred();
            read.mockReturnValueOnce(first.promise).mockResolvedValueOnce(Result.ok([]));

            presenter.init({ modelId: "article", entryId: "about", onTargetTitle });
            presenter.init({ modelId: "article", entryId: "contact", onTargetTitle });
            await flush();
            first.resolve(Result.ok([ABOUT]));
            await flush();

            expect(presenter.vm.found).toBeNull();
            expect(presenter.vm.pickedState).toBe("missing");
            expect(onTargetTitle).not.toHaveBeenCalledWith("About");
        });

        it("reads again when the stored model changes under the same entry id", async () => {
            const { presenter, read, onTargetTitle } = setup();
            presenter.init({ modelId: "article", entryId: "about", onTargetTitle });
            await flush();

            presenter.init({ modelId: "page", entryId: "about", onTargetTitle });
            await flush();

            expect(read).toHaveBeenCalledTimes(2);
            expect(read).toHaveBeenLastCalledWith("page", ["about"]);
        });

        it("reads again after dispose and a new init (remount)", async () => {
            const { presenter, read, onTargetTitle } = setup();

            presenter.init({ modelId: "article", entryId: "about", onTargetTitle });
            presenter.dispose();
            presenter.init({ modelId: "article", entryId: "about", onTargetTitle });
            await flush();

            expect(read).toHaveBeenCalledTimes(2);
            expect(presenter.vm.pickedState).toBe("found");
            expect(onTargetTitle).toHaveBeenCalledTimes(1);
        });

        it("clears the entry and reports no title when the stored id is removed", async () => {
            const { presenter, onTargetTitle } = setup();
            presenter.init({ modelId: "article", entryId: "about", onTargetTitle });
            await flush();

            presenter.init({ modelId: "article", entryId: null, onTargetTitle });

            expect(presenter.vm.pickedState).toBe("none");
            expect(presenter.vm.found).toBeNull();
            expect(onTargetTitle).toHaveBeenLastCalledWith(null);
        });
    });

    describe("pick", () => {
        it("returns the model and entry ids and reports the published title without a read", async () => {
            const { presenter, read, onTargetTitle } = setup();
            presenter.init({ modelId: "article", entryId: null, onTargetTitle });

            const selection = presenter.pick(ABOUT);
            presenter.init({ modelId: "article", entryId: "about", onTargetTitle });
            await flush();

            expect(selection.data).toEqual({ modelId: "article", entryId: "about" });
            expect(presenter.vm.found).toEqual(ABOUT);
            expect(presenter.vm.pickedState).toBe("found");
            expect(onTargetTitle).toHaveBeenLastCalledWith("About");
            expect(read).not.toHaveBeenCalled();
        });

        it("reports the latest title of a picked entry that is not published", () => {
            const { presenter, onTargetTitle } = setup();
            presenter.init({ modelId: "article", entryId: null, onTargetTitle });

            presenter.pick(CONTACT);

            expect(onTargetTitle).toHaveBeenLastCalledWith("Contact");
        });

        it("drops a pending read of the entry picked before", async () => {
            const { presenter, read, onTargetTitle } = setup();
            const first = deferred();
            read.mockReturnValueOnce(first.promise);
            presenter.init({ modelId: "article", entryId: "contact", onTargetTitle });

            presenter.pick(ABOUT);
            first.resolve(Result.ok([CONTACT]));
            await flush();

            expect(presenter.vm.found).toEqual(ABOUT);
            expect(onTargetTitle).toHaveBeenLastCalledWith("About");
        });
    });

    describe("missing model", () => {
        it("follows the form's missing flag", () => {
            const { presenter, onTargetTitle } = setup();
            presenter.init({ modelId: "gone", entryId: "about", onTargetTitle });
            expect(presenter.vm.modelMissing).toBe(false);

            presenter.setModelMissing(true);
            expect(presenter.vm.modelMissing).toBe(true);

            presenter.setModelMissing(false);
            expect(presenter.vm.modelMissing).toBe(false);
        });

        it("clearModel drops the flag, the entry, the search and the title", async () => {
            const { presenter, onTargetTitle } = setup();
            presenter.init({ modelId: "gone", entryId: "about", onTargetTitle });
            await flush();
            presenter.setModelMissing(true);

            presenter.clearModel();

            expect(presenter.vm.modelMissing).toBe(false);
            expect(presenter.vm.found).toBeNull();
            expect(presenter.vm.pickedState).toBe("none");
            expect(onTargetTitle).toHaveBeenLastCalledWith(null);
        });
    });

    describe("setModel", () => {
        it("clears the entry, the search and the title and returns the new model without an entry", async () => {
            const { presenter, read, search, onTargetTitle } = setup();
            presenter.init({ modelId: "article", entryId: "about", onTargetTitle });
            await flush();
            presenter.setSearch("ab");
            await vi.advanceTimersByTimeAsync(300);
            await flush();

            const data = presenter.setModel("page");
            presenter.init({ modelId: "page", entryId: null, onTargetTitle });
            await flush();

            expect(data).toEqual({ modelId: "page" });
            expect(presenter.vm.found).toBeNull();
            expect(presenter.vm.pickedState).toBe("none");
            expect(presenter.vm.fieldOptions.map(option => option.item)).toEqual([]);
            expect(onTargetTitle).toHaveBeenLastCalledWith(null);
            expect(read).toHaveBeenCalledTimes(1);
            expect(search).toHaveBeenCalledTimes(1);
        });

        it("drops a pending search and read of the model before", async () => {
            const { presenter, read, search, onTargetTitle } = setup();
            const pendingRead = deferred();
            const pendingSearch = deferred();
            read.mockReturnValueOnce(pendingRead.promise);
            search.mockReturnValueOnce(pendingSearch.promise);
            presenter.init({ modelId: "article", entryId: "about", onTargetTitle });
            presenter.setSearch("ab");
            await vi.advanceTimersByTimeAsync(300);

            presenter.setModel("page");
            pendingRead.resolve(Result.ok([ABOUT]));
            pendingSearch.resolve(Result.ok([ABOUT, CONTACT]));
            await flush();

            expect(presenter.vm.found).toBeNull();
            expect(presenter.vm.fieldOptions.map(option => option.item)).toEqual([]);
            expect(presenter.vm.searching).toBe(false);
            expect(onTargetTitle).not.toHaveBeenCalledWith("About");
        });

        it("searches the new model afterwards", async () => {
            const { presenter, search, onTargetTitle } = setup();
            presenter.init({ modelId: "article", entryId: null, onTargetTitle });

            presenter.setModel("page");
            presenter.setSearch("x");
            await vi.advanceTimersByTimeAsync(300);

            expect(search).toHaveBeenCalledWith("page", "x");
        });
    });

    describe("field", () => {
        it("shows the stored id from its read on, and nothing once the stored id goes", async () => {
            const { presenter, onTargetTitle } = setup();
            const values: Array<string | undefined> = [];
            const stop = reaction(
                () => presenter.vm.fieldValue,
                value => values.push(value)
            );

            presenter.init({ modelId: "article", entryId: "about", onTargetTitle });
            await flush();
            presenter.init({ modelId: "article", entryId: null, onTargetTitle });
            stop();

            expect(values).toEqual(["about", undefined]);
        });

        it("lists the stored entry first until a search answers without it", async () => {
            const { presenter, search, onTargetTitle } = setup();
            search.mockResolvedValueOnce(Result.ok([CONTACT]));
            const lists: string[] = [];
            const stop = reaction(
                () => presenter.vm.fieldOptions.map(option => option.label).join(","),
                labels => lists.push(labels)
            );

            presenter.init({ modelId: "article", entryId: "about", onTargetTitle });
            await flush();
            presenter.setSearch("con");
            await vi.advanceTimersByTimeAsync(300);
            await flush();
            stop();

            expect(lists).toEqual(["about", "About (draft)", "", "Contact"]);
            expect(presenter.vm.fieldOptions).toEqual([
                { label: "Contact", value: "contact", item: CONTACT }
            ]);
        });

        it("keeps the bare id as the option of an entry the read does not return", async () => {
            const { presenter, read, onTargetTitle } = setup();
            read.mockResolvedValueOnce(Result.ok([]));

            presenter.init({ modelId: "article", entryId: "gone", onTargetTitle });
            await flush();

            expect(presenter.vm.fieldOptions).toEqual([{ label: "gone", value: "gone" }]);
            expect(presenter.vm.found).toBeNull();
        });

        it("holds the found entry only once it is read", async () => {
            const { presenter, onTargetTitle } = setup();
            const found: Array<CmsEntryOption | null> = [];
            const stop = reaction(
                () => presenter.vm.found,
                entry => found.push(entry)
            );

            presenter.init({ modelId: "article", entryId: "about", onTargetTitle });
            expect(presenter.vm.found).toBeNull();
            await flush();
            stop();

            expect(found).toEqual([ABOUT]);
        });
    });

    describe("select", () => {
        it("returns nothing for the stored id", async () => {
            const { presenter, onTargetTitle } = setup();
            presenter.init({ modelId: "article", entryId: "about", onTargetTitle });
            await flush();

            expect(presenter.select("about")).toBeNull();
        });

        it("picks a searched entry without a read", async () => {
            const { presenter, read, search, onTargetTitle } = setup();
            presenter.init({ modelId: "article", entryId: null, onTargetTitle });
            presenter.setSearch("c");
            await vi.advanceTimersByTimeAsync(300);
            await flush();

            const data = presenter.select("contact");
            presenter.init({ modelId: "article", entryId: "contact", onTargetTitle });
            await flush();

            expect(data).toEqual({
                data: { modelId: "article", entryId: "contact" },
                title: "Contact"
            });
            expect(presenter.vm.found).toEqual(CONTACT);
            expect(onTargetTitle).toHaveBeenLastCalledWith("Contact");
            expect(search).toHaveBeenCalledTimes(1);
            expect(read).not.toHaveBeenCalled();
        });

        it("keeps only the model for a value no option holds", async () => {
            const { presenter, onTargetTitle } = setup();
            presenter.init({ modelId: "article", entryId: "about", onTargetTitle });
            await flush();

            expect(presenter.select("")).toEqual({ data: { modelId: "article" }, title: null });
            expect(presenter.vm.found).toEqual(ABOUT);
        });

        it("stores nothing for a value no option holds without a model", () => {
            const { presenter, onTargetTitle } = setup();
            presenter.init({ modelId: null, entryId: null, onTargetTitle });

            expect(presenter.select("x")).toEqual({ data: {}, title: null });
        });
    });
});
