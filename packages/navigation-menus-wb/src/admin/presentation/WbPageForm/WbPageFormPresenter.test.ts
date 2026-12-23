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
import type { WbPageOption } from "~/admin/domain/WbPageOption.js";
import { SearchPagesUseCase } from "~/admin/features/SearchPages/abstractions/index.js";
import { GetPagesByEntryIdsUseCase } from "~/admin/features/GetPagesByEntryIds/abstractions/index.js";
import { WbPageFormPresenterFeature } from "./feature.js";
import type { WbPageFormPresenter } from "./abstractions.js";

type PagesResult = Result<WbPageOption[], DomainError>;

interface IDeferred {
    promise: Promise<PagesResult>;
    resolve: (value: PagesResult) => void;
}

interface ISetup {
    presenter: WbPageFormPresenter.Interface;
    search: ReturnType<typeof vi.fn>;
    read: ReturnType<typeof vi.fn>;
    onTargetTitle: Mock<(title: string | null) => void>;
}

const deferred = (): IDeferred => {
    let resolve: (value: PagesResult) => void = () => undefined;
    const promise = new Promise<PagesResult>(done => {
        resolve = done;
    });
    return { promise, resolve };
};

const page = (entryId: string, title: string): WbPageOption => ({
    entryId,
    rootEntryId: `root-${entryId}`,
    title,
    path: `/${entryId}`,
    language: "en",
    isDraft: false,
    languageMismatch: false
});

const ABOUT = page("about", "About");
const CONTACT = page("contact", "Contact");

const setup = (): ISetup => {
    const search = vi.fn(async (): Promise<PagesResult> => Result.ok([ABOUT, CONTACT]));
    const read = vi.fn(async (): Promise<PagesResult> => Result.ok([ABOUT]));
    const container = new Container();
    container.registerInstance(SearchPagesUseCase, {
        execute: search
    } as unknown as SearchPagesUseCase.Interface);
    container.registerInstance(GetPagesByEntryIdsUseCase, {
        execute: read
    } as unknown as GetPagesByEntryIdsUseCase.Interface);
    WbPageFormPresenterFeature.register(container);
    const { presenter } = WbPageFormPresenterFeature.resolve(container);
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

describe("WbPageFormPresenter", () => {
    describe("search", () => {
        it("searches 300 ms after the last keystroke", async () => {
            const { presenter, search, onTargetTitle } = setup();
            presenter.init({ entryId: null, language: "en", onTargetTitle });

            presenter.setSearch("a");
            expect(presenter.vm.searching).toBe(true);
            await vi.advanceTimersByTimeAsync(200);
            presenter.setSearch("ab");
            await vi.advanceTimersByTimeAsync(299);
            expect(search).not.toHaveBeenCalled();
            await vi.advanceTimersByTimeAsync(1);

            expect(search).toHaveBeenCalledTimes(1);
            expect(search).toHaveBeenCalledWith("ab", "en");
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
            presenter.init({ entryId: null, language: "en", onTargetTitle });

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
            presenter.init({ entryId: null, language: "en", onTargetTitle });
            presenter.setSearch("ab");
            await vi.advanceTimersByTimeAsync(300);
            await flush();
            expect(presenter.vm.fieldOptions.map(option => option.item)).toHaveLength(2);

            search.mockResolvedValueOnce(
                Result.fail(new DomainError({ code: "Wb/Page/Failed", message: "No access." }))
            );
            presenter.setSearch("abc");
            await vi.advanceTimersByTimeAsync(300);
            await flush();

            expect(presenter.vm.fieldOptions.map(option => option.item)).toEqual([]);
            expect(presenter.vm.searchError).toBe("No access.");
            expect(presenter.vm.searching).toBe(false);
        });

        it("makes no call after dispose", async () => {
            const { presenter, search, onTargetTitle } = setup();
            presenter.init({ entryId: null, language: "en", onTargetTitle });

            presenter.setSearch("ab");
            presenter.dispose();
            await vi.advanceTimersByTimeAsync(1000);

            expect(search).not.toHaveBeenCalled();
        });
    });

    describe("language", () => {
        it("searches without a language when the menu has none", async () => {
            const { presenter, search, onTargetTitle } = setup();
            presenter.init({ entryId: null, language: null, onTargetTitle });

            presenter.setSearch("ab");
            await vi.advanceTimersByTimeAsync(300);

            expect(search).toHaveBeenCalledWith("ab", null);
        });

        it("reads the stored page again when the menu language changes", async () => {
            const { presenter, read, onTargetTitle } = setup();
            presenter.init({ entryId: "about", language: "en", onTargetTitle });
            await flush();

            presenter.init({ entryId: "about", language: "de", onTargetTitle });
            await flush();

            expect(read).toHaveBeenCalledTimes(2);
            expect(read).toHaveBeenLastCalledWith(["about"], "de");
        });

        it("runs the current search again in the new language", async () => {
            const { presenter, search, onTargetTitle } = setup();
            presenter.init({ entryId: null, language: "en", onTargetTitle });
            presenter.setSearch("ab");
            await vi.advanceTimersByTimeAsync(300);
            await flush();
            expect(presenter.vm.fieldOptions.map(option => option.item)).toEqual([ABOUT, CONTACT]);
            const next = deferred();
            search.mockReturnValueOnce(next.promise);

            presenter.init({ entryId: null, language: "de", onTargetTitle });

            expect(presenter.vm.fieldOptions.map(option => option.item)).toEqual([]);
            expect(presenter.vm.searching).toBe(true);
            expect(search).toHaveBeenLastCalledWith("ab", "de");
            next.resolve(Result.ok([CONTACT]));
            await flush();
            expect(presenter.vm.fieldOptions.map(option => option.item)).toEqual([CONTACT]);
            expect(presenter.vm.searching).toBe(false);
        });

        it("drops a pending answer in the old language", async () => {
            const { presenter, search, onTargetTitle } = setup();
            const first = deferred();
            search.mockReturnValueOnce(first.promise);
            presenter.init({ entryId: null, language: "en", onTargetTitle });
            presenter.setSearch("");
            await vi.advanceTimersByTimeAsync(300);

            presenter.init({ entryId: null, language: "de", onTargetTitle });
            first.resolve(Result.ok([ABOUT]));
            await flush();

            expect(search).toHaveBeenCalledTimes(2);
            expect(search).toHaveBeenLastCalledWith("", "de");
            expect(presenter.vm.fieldOptions.map(option => option.item)).toEqual([ABOUT, CONTACT]);
        });

        it("does not search on a language change before any search", async () => {
            const { presenter, search, onTargetTitle } = setup();
            presenter.init({ entryId: null, language: "en", onTargetTitle });

            presenter.init({ entryId: null, language: "de", onTargetTitle });
            await flush();

            expect(search).not.toHaveBeenCalled();
            expect(presenter.vm.fieldOptions.map(option => option.item)).toEqual([]);
        });

        it("passes the read title through to onTargetTitle", async () => {
            const { presenter, read, onTargetTitle } = setup();
            read.mockResolvedValueOnce(
                Result.ok([{ ...ABOUT, title: "About (published)", isDraft: false }])
            );

            presenter.init({ entryId: "about", language: "en", onTargetTitle });
            await flush();

            expect(onTargetTitle).toHaveBeenCalledWith("About (published)");
        });
    });

    describe("stored page", () => {
        it("reports no title when no page is stored, without a read", async () => {
            const { presenter, read, onTargetTitle } = setup();

            presenter.init({ entryId: null, language: "en", onTargetTitle });

            expect(presenter.vm.pickedState).toBe("none");
            expect(presenter.vm.found).toBeNull();
            expect(onTargetTitle).toHaveBeenCalledWith(null);
            expect(read).not.toHaveBeenCalled();
        });

        it("reads the stored page back once and reports its title", async () => {
            const { presenter, read, onTargetTitle } = setup();

            presenter.init({ entryId: "about", language: "en", onTargetTitle });
            expect(presenter.vm.pickedState).toBe("loading");
            await flush();
            presenter.init({ entryId: "about", language: "en", onTargetTitle });
            await flush();

            expect(read).toHaveBeenCalledTimes(1);
            expect(read).toHaveBeenCalledWith(["about"], "en");
            expect(presenter.vm.pickedState).toBe("found");
            expect(presenter.vm.found).toEqual(ABOUT);
            expect(onTargetTitle).toHaveBeenCalledTimes(1);
            expect(onTargetTitle).toHaveBeenCalledWith("About");
        });

        it("reports no title for an untitled page", async () => {
            const { presenter, read, onTargetTitle } = setup();
            read.mockResolvedValueOnce(Result.ok([{ ...ABOUT, title: "" }]));

            presenter.init({ entryId: "about", language: "en", onTargetTitle });
            await flush();
            presenter.pick({ ...CONTACT, title: "" });

            expect(presenter.vm.pickedState).toBe("found");
            expect(onTargetTitle.mock.calls).toEqual([[null], [null]]);
        });

        it("shows a page the read does not return as missing", async () => {
            const { presenter, read, onTargetTitle } = setup();
            read.mockResolvedValueOnce(Result.ok([]));

            presenter.init({ entryId: "gone", language: "en", onTargetTitle });
            await flush();

            expect(presenter.vm.pickedState).toBe("missing");
            expect(presenter.vm.found).toBeNull();
            expect(onTargetTitle).toHaveBeenCalledWith(null);
        });

        it("shows a failed read and reports no title", async () => {
            const { presenter, read, onTargetTitle } = setup();
            read.mockResolvedValueOnce(Result.fail(new DomainError({ message: "Down." })));

            presenter.init({ entryId: "about", language: "en", onTargetTitle });
            await flush();

            expect(presenter.vm.pickedState).toBe("failed");
            expect(presenter.vm.found).toBeNull();
            expect(onTargetTitle).toHaveBeenCalledWith(null);
        });

        it("drops the read of a page no longer stored", async () => {
            const { presenter, read, onTargetTitle } = setup();
            const first = deferred();
            read.mockReturnValueOnce(first.promise);

            presenter.init({ entryId: "about", language: "en", onTargetTitle });
            presenter.init({ entryId: "contact", language: "en", onTargetTitle });
            await flush();
            first.resolve(Result.ok([ABOUT]));
            await flush();

            expect(presenter.vm.found).toBeNull();
            expect(presenter.vm.pickedState).toBe("missing");
            expect(onTargetTitle).not.toHaveBeenCalledWith("About");
        });

        it("reads again after dispose and a new init (remount)", async () => {
            const { presenter, read, onTargetTitle } = setup();

            presenter.init({ entryId: "about", language: "en", onTargetTitle });
            presenter.dispose();
            presenter.init({ entryId: "about", language: "en", onTargetTitle });
            await flush();

            expect(read).toHaveBeenCalledTimes(2);
            expect(presenter.vm.pickedState).toBe("found");
            expect(onTargetTitle).toHaveBeenCalledTimes(1);
        });

        it("clears the page and reports no title when the stored id is removed", async () => {
            const { presenter, onTargetTitle } = setup();
            presenter.init({ entryId: "about", language: "en", onTargetTitle });
            await flush();

            presenter.init({ entryId: null, language: "en", onTargetTitle });

            expect(presenter.vm.pickedState).toBe("none");
            expect(presenter.vm.found).toBeNull();
            expect(onTargetTitle).toHaveBeenLastCalledWith(null);
        });
    });

    describe("pick", () => {
        it("returns the page id and root id and reports the title without a read", async () => {
            const { presenter, read, onTargetTitle } = setup();
            presenter.init({ entryId: null, language: "en", onTargetTitle });

            const selection = presenter.pick(CONTACT);
            presenter.init({ entryId: "contact", language: "en", onTargetTitle });
            await flush();

            expect(selection.data).toEqual({ entryId: "contact", rootEntryId: "root-contact" });
            expect(presenter.vm.found).toEqual(CONTACT);
            expect(presenter.vm.pickedState).toBe("found");
            expect(onTargetTitle).toHaveBeenLastCalledWith("Contact");
            expect(read).not.toHaveBeenCalled();
        });

        it("drops a pending read of the page picked before", async () => {
            const { presenter, read, onTargetTitle } = setup();
            const first = deferred();
            read.mockReturnValueOnce(first.promise);
            presenter.init({ entryId: "about", language: "en", onTargetTitle });

            presenter.pick(CONTACT);
            first.resolve(Result.ok([ABOUT]));
            await flush();

            expect(presenter.vm.found).toEqual(CONTACT);
            expect(onTargetTitle).toHaveBeenLastCalledWith("Contact");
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

            presenter.init({ entryId: "about", language: "en", onTargetTitle });
            await flush();
            presenter.init({ entryId: null, language: "en", onTargetTitle });
            stop();

            expect(values).toEqual(["about", undefined]);
        });

        it("lists the stored page first until a search answers without it", async () => {
            const { presenter, search, onTargetTitle } = setup();
            search.mockResolvedValueOnce(Result.ok([CONTACT]));
            const lists: string[] = [];
            const stop = reaction(
                () => presenter.vm.fieldOptions.map(option => option.label).join(","),
                labels => lists.push(labels)
            );

            presenter.init({ entryId: "about", language: "en", onTargetTitle });
            await flush();
            presenter.setSearch("con");
            await vi.advanceTimersByTimeAsync(300);
            await flush();
            stop();

            expect(lists).toEqual(["about", "About", "", "Contact"]);
            expect(presenter.vm.fieldOptions).toEqual([
                { label: "Contact", value: "contact", item: CONTACT }
            ]);
        });

        it("keeps the bare id as the option of a page the read does not return", async () => {
            const { presenter, read, onTargetTitle } = setup();
            read.mockResolvedValueOnce(Result.ok([]));

            presenter.init({ entryId: "gone", language: "en", onTargetTitle });
            await flush();

            expect(presenter.vm.fieldOptions).toEqual([{ label: "gone", value: "gone" }]);
            expect(presenter.vm.found).toBeNull();
        });

        it("holds the found page only once it is read", async () => {
            const { presenter, onTargetTitle } = setup();
            const found: Array<WbPageOption | null> = [];
            const stop = reaction(
                () => presenter.vm.found,
                item => found.push(item)
            );

            presenter.init({ entryId: "about", language: "en", onTargetTitle });
            expect(presenter.vm.found).toBeNull();
            await flush();
            stop();

            expect(found).toEqual([ABOUT]);
        });
    });

    describe("select", () => {
        it("returns nothing for the stored id", async () => {
            const { presenter, onTargetTitle } = setup();
            presenter.init({ entryId: "about", language: "en", onTargetTitle });
            await flush();

            expect(presenter.select("about")).toBeNull();
        });

        it("picks a searched page without a read", async () => {
            const { presenter, read, search, onTargetTitle } = setup();
            presenter.init({ entryId: null, language: "en", onTargetTitle });
            presenter.setSearch("c");
            await vi.advanceTimersByTimeAsync(300);
            await flush();

            const data = presenter.select("contact");
            presenter.init({ entryId: "contact", language: "en", onTargetTitle });
            await flush();

            expect(data).toEqual({
                data: { entryId: "contact", rootEntryId: "root-contact" },
                title: "Contact"
            });
            expect(presenter.vm.found).toEqual(CONTACT);
            expect(onTargetTitle).toHaveBeenLastCalledWith("Contact");
            expect(search).toHaveBeenCalledTimes(1);
            expect(read).not.toHaveBeenCalled();
        });

        it("stores no page for a value no option holds", async () => {
            const { presenter, onTargetTitle } = setup();
            presenter.init({ entryId: "about", language: "en", onTargetTitle });
            await flush();

            expect(presenter.select("")).toEqual({ data: {}, title: null });
            expect(presenter.vm.found).toEqual(ABOUT);
        });
    });
});
