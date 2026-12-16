import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { Mock } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import type { SettingPlaceholder } from "~/admin/domain/settings/SettingPlaceholder.js";
import type { SettingPreview } from "~/admin/domain/settings/SettingPreview.js";
import { ListSettingPlaceholdersUseCase } from "~/admin/features/ListSettingPlaceholders/abstractions/index.js";
import { ListSettingPlaceholdersFeature } from "~/admin/features/ListSettingPlaceholders/feature.js";
import { ListSettingPlaceholdersGateway } from "~/admin/features/ListSettingPlaceholders/abstractions/index.js";
import { ListSettingPlaceholdersRepository } from "~/admin/features/ListSettingPlaceholders/ListSettingPlaceholdersRepository.js";
import { PreviewSettingUseCase } from "~/admin/features/PreviewSetting/abstractions/index.js";
import { UrlTemplateInputPresenter as Abstraction } from "./abstractions.js";
import type { UrlTemplateInputInit } from "./abstractions.js";
import { UrlTemplateInputPresenter } from "./UrlTemplateInputPresenter.js";

const PLACEHOLDERS: SettingPlaceholder[] = [
    { key: "slug", label: "Slug", kind: "field", uniquePerEntry: true, warning: null },
    {
        key: "title",
        label: "Title",
        kind: "field",
        uniquePerEntry: false,
        warning: { code: "notUnique", message: "Titles can repeat." }
    }
];

const DATED: SettingPlaceholder[] = [
    ...PLACEHOLDERS,
    {
        key: "entry.firstPublishedOn",
        label: "First published on",
        kind: "date",
        uniquePerEntry: false,
        warning: null
    }
];

const preview = (overrides: Partial<SettingPreview> = {}): SettingPreview => ({
    url: "https://a.b/x",
    reason: null,
    placeholder: null,
    errors: [],
    warnings: [],
    ...overrides
});

interface Deferred<T> {
    promise: Promise<T>;
    resolve(value: T): void;
}

const defer = <T>(): Deferred<T> => {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>(res => {
        resolve = res;
    });
    return { promise, resolve };
};

const CONTEXT = { modelId: "article" };

describe("UrlTemplateInputPresenter", () => {
    let list: ReturnType<typeof vi.fn>;
    let previewUseCase: ReturnType<typeof vi.fn>;
    let onChange: Mock<(value: string) => void>;
    let presenter: Abstraction.Interface;

    const input = (overrides: Partial<UrlTemplateInputInit> = {}): UrlTemplateInputInit => ({
        settingKey: "cms.entryUrlTemplate",
        value: "/blog",
        context: CONTEXT,
        readOnly: false,
        baseUrl: null,
        trailingSlash: null,
        onChange,
        ...overrides
    });

    const create = (): Abstraction.Interface => {
        const container = new Container();
        container.registerInstance(ListSettingPlaceholdersUseCase, {
            execute: list
        } as unknown as ListSettingPlaceholdersUseCase.Interface);
        container.registerInstance(PreviewSettingUseCase, {
            execute: previewUseCase
        } as unknown as PreviewSettingUseCase.Interface);
        container.register(UrlTemplateInputPresenter);
        return container.resolve(Abstraction);
    };

    beforeEach(() => {
        vi.useFakeTimers();
        list = vi.fn(async () => Result.ok(PLACEHOLDERS));
        previewUseCase = vi.fn(async () => Result.ok(preview()));
        onChange = vi.fn<(value: string) => void>();
        presenter = create();
        presenter.init(input());
    });

    afterEach(() => {
        presenter.dispose();
        vi.useRealTimers();
    });

    describe("placeholders", () => {
        it("loads on the first open only", async () => {
            presenter.openPlaceholders();
            expect(presenter.vm.placeholdersLoading).toBe(true);
            await vi.advanceTimersByTimeAsync(0);

            expect(presenter.vm.placeholdersLoading).toBe(false);
            expect(presenter.vm.placeholders).toEqual(PLACEHOLDERS);
            presenter.openPlaceholders();
            await vi.advanceTimersByTimeAsync(0);

            expect(list).toHaveBeenCalledTimes(1);
            expect(list).toHaveBeenCalledWith("cms.entryUrlTemplate", CONTEXT);
        });

        it("does not load before the menu opens", async () => {
            await vi.advanceTimersByTimeAsync(1000);
            expect(list).not.toHaveBeenCalled();
        });

        it("loads without context when there is none", async () => {
            presenter.init(input({ context: null }));
            presenter.openPlaceholders();
            await vi.advanceTimersByTimeAsync(0);
            expect(list).toHaveBeenCalledWith("cms.entryUrlTemplate", null);
        });

        it("shows the text of a failed load and retries on the next open", async () => {
            list.mockResolvedValueOnce(Result.fail(new DomainError({ message: "boom" })));
            presenter.openPlaceholders();
            await vi.advanceTimersByTimeAsync(0);
            expect(presenter.vm.placeholdersError).toBe("Couldn't load the placeholders.");

            presenter.openPlaceholders();
            await vi.advanceTimersByTimeAsync(0);
            expect(list).toHaveBeenCalledTimes(2);
            expect(presenter.vm.placeholdersError).toBeNull();
            expect(presenter.vm.placeholders).toEqual(PLACEHOLDERS);
        });

        it("a new context loads again on the next open", async () => {
            presenter.openPlaceholders();
            await vi.advanceTimersByTimeAsync(0);
            presenter.init(input({ context: { modelId: "page" } }));
            presenter.openPlaceholders();
            await vi.advanceTimersByTimeAsync(0);
            expect(list).toHaveBeenCalledTimes(2);
            expect(list).toHaveBeenLastCalledWith("cms.entryUrlTemplate", { modelId: "page" });
        });

        it("a second input with the same key and context reuses the screen's repository cache", async () => {
            const gateway = vi.fn(async () => PLACEHOLDERS);
            const root = new Container();
            ListSettingPlaceholdersFeature.register(root);
            const child = root.createChildContainer();
            child.registerInstance(ListSettingPlaceholdersGateway, {
                execute: gateway
            } as unknown as ListSettingPlaceholdersGateway.Interface);
            child.register(ListSettingPlaceholdersRepository).inSingletonScope();
            root.registerInstance(PreviewSettingUseCase, {
                execute: previewUseCase
            } as unknown as PreviewSettingUseCase.Interface);
            root.register(UrlTemplateInputPresenter);

            const first = child.resolve(Abstraction);
            const second = child.resolve(Abstraction);
            first.init(input());
            second.init(input());
            first.openPlaceholders();
            await vi.advanceTimersByTimeAsync(0);
            second.openPlaceholders();
            await vi.advanceTimersByTimeAsync(0);

            expect(gateway).toHaveBeenCalledTimes(1);
            expect(second.vm.placeholders).toEqual(PLACEHOLDERS);
            first.dispose();
            second.dispose();
        });
    });

    describe("insert and edit", () => {
        it("appends {key} at the end and returns the caret after it", () => {
            const caret = presenter.insert("slug", 5, 5);
            expect(onChange).toHaveBeenCalledWith("/blog{slug}");
            expect(presenter.vm.value).toBe("/blog{slug}");
            expect(caret).toBe(11);
        });

        it("inserts {key} at the caret", () => {
            const caret = presenter.insert("slug", 1, 1);
            expect(presenter.vm.value).toBe("/{slug}blog");
            expect(caret).toBe(7);
        });

        it("replaces the selection with {key}", () => {
            const caret = presenter.insert("slug", 1, 5);
            expect(onChange).toHaveBeenCalledWith("/{slug}");
            expect(caret).toBe(7);
        });

        it("inserts a date placeholder with the year format", async () => {
            list.mockResolvedValueOnce(Result.ok(DATED));
            presenter.openPlaceholders();
            await vi.advanceTimersByTimeAsync(0);
            const caret = presenter.insert("entry.firstPublishedOn", 5, 5);
            expect(presenter.vm.value).toBe("/blog{entry.firstPublishedOn:date:YYYY}");
            expect(caret).toBe(39);
        });

        it("setValue reports the change", () => {
            presenter.setValue("/news");
            expect(onChange).toHaveBeenCalledWith("/news");
            expect(presenter.vm.value).toBe("/news");
        });

        it("read-only: insert does nothing and the vm says read-only", () => {
            presenter.init(input({ readOnly: true }));
            presenter.insert("slug", 5, 5);
            expect(onChange).not.toHaveBeenCalled();
            expect(presenter.vm.readOnly).toBe(true);
        });
    });

    describe("placeholder row", () => {
        const MANY: SettingPlaceholder[] = ["a", "b", "c", "d", "e", "f", "g"].map(key => ({
            key,
            label: key.toUpperCase(),
            kind: "field",
            uniquePerEntry: false,
            warning: null
        }));

        it("is hidden until focus and hides on blur", () => {
            expect(presenter.vm.showPlaceholders).toBe(false);
            presenter.focus();
            expect(presenter.vm.showPlaceholders).toBe(true);
            presenter.blur();
            expect(presenter.vm.showPlaceholders).toBe(false);
        });

        it("reports the focus visit as focused", () => {
            expect(presenter.vm.focused).toBe(false);
            presenter.focus();
            expect(presenter.vm.focused).toBe(true);
            presenter.blur();
            expect(presenter.vm.focused).toBe(false);
        });

        it("a blur during a pointer press hides the row only after the press", async () => {
            presenter.focus();
            presenter.pointerDown();
            presenter.blur();
            expect(presenter.vm.showPlaceholders).toBe(true);
            presenter.pointerUp();
            expect(presenter.vm.showPlaceholders).toBe(true);
            await vi.advanceTimersByTimeAsync(0);
            expect(presenter.vm.showPlaceholders).toBe(false);
        });

        it("a re-focus before the deferred blur keeps the visit", async () => {
            presenter.focus();
            presenter.pointerDown();
            presenter.blur();
            presenter.pointerUp();
            presenter.focus();
            await vi.advanceTimersByTimeAsync(0);
            expect(presenter.vm.showPlaceholders).toBe(true);
        });

        it("a press that ended before the blur hides the row at once", () => {
            presenter.focus();
            presenter.pointerDown();
            presenter.pointerUp();
            presenter.blur();
            expect(presenter.vm.showPlaceholders).toBe(false);
        });

        it("dispose cancels a pending blur", async () => {
            presenter.focus();
            presenter.pointerDown();
            presenter.blur();
            presenter.pointerUp();
            presenter.dispose();
            await vi.advanceTimersByTimeAsync(0);
            expect(presenter.vm.showPlaceholders).toBe(true);
        });

        it("stays while the full menu is open after focus left", () => {
            presenter.focus();
            presenter.setMenuOpen(true);
            presenter.blur();
            expect(presenter.vm.showPlaceholders).toBe(true);
            expect(presenter.vm.menuOpen).toBe(true);
        });

        it("closing the menu keeps the row: focus returns to its trigger", () => {
            presenter.focus();
            presenter.setMenuOpen(true);
            presenter.blur();
            presenter.setMenuOpen(false);
            expect(presenter.vm.showPlaceholders).toBe(true);
            presenter.blur();
            expect(presenter.vm.showPlaceholders).toBe(false);
        });

        it("loads the placeholders once per focus visit", async () => {
            presenter.focus();
            presenter.focus();
            await vi.advanceTimersByTimeAsync(0);
            expect(list).toHaveBeenCalledTimes(1);
            expect(list).toHaveBeenCalledWith("cms.entryUrlTemplate", CONTEXT);
        });

        it("offers the slug, the entry ID and the first published date first", async () => {
            const ordered: SettingPlaceholder[] = [
                ...MANY,
                {
                    key: "entry.firstPublishedOn",
                    label: "First published on",
                    kind: "date",
                    uniquePerEntry: false,
                    warning: null
                },
                {
                    key: "entry.entryId",
                    label: "Entry ID",
                    kind: "text",
                    uniquePerEntry: true,
                    warning: null
                },
                {
                    key: "entry.values.slug",
                    label: "Slug",
                    kind: "text",
                    uniquePerEntry: false,
                    warning: null
                }
            ];
            list.mockResolvedValueOnce(Result.ok(ordered));
            presenter.focus();
            await vi.advanceTimersByTimeAsync(0);
            expect(presenter.vm.quickPlaceholders.map(placeholder => placeholder.key)).toEqual([
                "entry.values.slug",
                "entry.entryId",
                "entry.firstPublishedOn",
                "a",
                "b"
            ]);
        });

        it("offers the first five placeholders in endpoint order", async () => {
            list.mockResolvedValueOnce(Result.ok(MANY));
            presenter.focus();
            await vi.advanceTimersByTimeAsync(0);
            expect(presenter.vm.quickPlaceholders.map(placeholder => placeholder.key)).toEqual([
                "a",
                "b",
                "c",
                "d",
                "e"
            ]);
            expect(presenter.vm.placeholders).toHaveLength(7);
        });

        it("read-only: no row, no placeholders and no preview on focus", async () => {
            presenter.init(input({ readOnly: true }));
            presenter.focus();
            await vi.advanceTimersByTimeAsync(0);
            expect(presenter.vm.showPlaceholders).toBe(false);
            expect(list).not.toHaveBeenCalled();
            expect(previewUseCase).not.toHaveBeenCalled();
        });
    });

    describe("preview", () => {
        it("makes no request without focus, not even after edits", async () => {
            presenter.setValue("/a");
            await vi.advanceTimersByTimeAsync(2000);
            expect(previewUseCase).not.toHaveBeenCalled();
            expect(presenter.vm.previewUrl).toBeNull();
        });

        it("runs on focus and shows the URL", async () => {
            presenter.focus();
            expect(presenter.vm.previewLoading).toBe(true);
            await vi.advanceTimersByTimeAsync(0);

            expect(previewUseCase).toHaveBeenCalledTimes(1);
            expect(previewUseCase).toHaveBeenCalledWith("cms.entryUrlTemplate", "/blog", CONTEXT);
            expect(presenter.vm.previewLoading).toBe(false);
            expect(presenter.vm.previewUrl).toBe("https://a.b/x");
            expect(presenter.vm.previewMessage).toBeNull();
            expect(presenter.vm.previewLine).toBe("Preview: https://a.b/x");
        });

        it("puts the base URL before the previewed path", async () => {
            previewUseCase.mockResolvedValueOnce(Result.ok(preview({ url: "/blog/hello" })));
            presenter.init(input({ baseUrl: "https://site.com/" }));
            presenter.focus();
            await vi.advanceTimersByTimeAsync(0);
            expect(presenter.vm.previewLine).toBe("Preview: https://site.com/blog/hello");
        });

        it("applies the trailing-slash mode to the preview", async () => {
            previewUseCase.mockResolvedValueOnce(Result.ok(preview({ url: "/blog/hello" })));
            presenter.init(input({ baseUrl: "https://site.com", trailingSlash: "add" }));
            presenter.focus();
            await vi.advanceTimersByTimeAsync(0);
            expect(presenter.vm.previewLine).toBe("Preview: https://site.com/blog/hello/");
        });

        it("shows the path alone without a base URL", async () => {
            previewUseCase.mockResolvedValueOnce(Result.ok(preview({ url: "/blog/hello" })));
            presenter.focus();
            await vi.advanceTimersByTimeAsync(0);
            expect(presenter.vm.previewLine).toBe("Preview: /blog/hello");
        });

        it("a re-focus with the same value makes no second call", async () => {
            presenter.focus();
            await vi.advanceTimersByTimeAsync(0);
            presenter.blur();
            presenter.focus();
            await vi.advanceTimersByTimeAsync(0);
            expect(previewUseCase).toHaveBeenCalledTimes(1);
        });

        it("a re-focus with a new value previews it", async () => {
            presenter.focus();
            await vi.advanceTimersByTimeAsync(0);
            presenter.blur();
            presenter.init(input({ value: "/news" }));
            presenter.focus();
            await vi.advanceTimersByTimeAsync(0);
            expect(previewUseCase).toHaveBeenCalledTimes(2);
            expect(previewUseCase).toHaveBeenLastCalledWith(
                "cms.entryUrlTemplate",
                "/news",
                CONTEXT
            );
        });

        it("no preview on focus with an empty value", async () => {
            presenter.init(input({ value: "" }));
            presenter.focus();
            await vi.advanceTimersByTimeAsync(0);
            expect(previewUseCase).not.toHaveBeenCalled();
        });

        it("while focused, an edit re-runs it 600 ms after the last change", async () => {
            presenter.focus();
            await vi.advanceTimersByTimeAsync(0);

            presenter.setValue("/a");
            await vi.advanceTimersByTimeAsync(400);
            presenter.setValue("/ab");
            await vi.advanceTimersByTimeAsync(599);
            expect(previewUseCase).toHaveBeenCalledTimes(1);

            await vi.advanceTimersByTimeAsync(1);
            expect(previewUseCase).toHaveBeenCalledTimes(2);
            expect(previewUseCase).toHaveBeenLastCalledWith("cms.entryUrlTemplate", "/ab", CONTEXT);
        });

        it("an inserted placeholder re-runs it", async () => {
            presenter.focus();
            await vi.advanceTimersByTimeAsync(0);
            presenter.insert("slug", 5, 5);
            await vi.advanceTimersByTimeAsync(600);
            expect(previewUseCase).toHaveBeenLastCalledWith(
                "cms.entryUrlTemplate",
                "/blog{slug}",
                CONTEXT
            );
        });

        it("dispose clears the pending debounce", async () => {
            presenter.focus();
            await vi.advanceTimersByTimeAsync(0);
            presenter.setValue("/a");
            presenter.dispose();
            await vi.advanceTimersByTimeAsync(2000);
            expect(previewUseCase).toHaveBeenCalledTimes(1);
        });

        it("a new context resets the preview to idle without a request", async () => {
            presenter.focus();
            await vi.advanceTimersByTimeAsync(0);
            expect(presenter.vm.previewUrl).toBe("https://a.b/x");

            presenter.blur();
            presenter.init(input({ context: { modelId: "page" } }));
            expect(presenter.vm.previewUrl).toBeNull();
            expect(presenter.vm.previewLoading).toBe(false);

            presenter.setValue("/x");
            await vi.advanceTimersByTimeAsync(2000);
            expect(previewUseCase).toHaveBeenCalledTimes(1);
        });

        it("an init with the same context keeps the preview", async () => {
            presenter.focus();
            await vi.advanceTimersByTimeAsync(0);
            presenter.init(input({ value: "/blog2", context: { modelId: "article" } }));
            expect(presenter.vm.previewUrl).toBe("https://a.b/x");
            expect(presenter.vm.value).toBe("/blog2");
        });

        it("an init with readOnly resets the preview, a later editable init shows none", async () => {
            presenter.focus();
            await vi.advanceTimersByTimeAsync(0);
            expect(presenter.vm.previewUrl).toBe("https://a.b/x");

            presenter.init(input({ readOnly: true }));
            expect(presenter.vm.previewUrl).toBeNull();
            expect(presenter.vm.previewLine).toBeNull();

            presenter.init(input());
            expect(presenter.vm.previewUrl).toBeNull();
            expect(presenter.vm.previewWarnings).toEqual([]);
        });

        it("drops a stale answer", async () => {
            const first = defer<Result<SettingPreview, DomainError>>();
            previewUseCase.mockReturnValueOnce(first.promise);
            presenter.focus();
            presenter.setValue("/b");
            await vi.advanceTimersByTimeAsync(600);
            expect(previewUseCase).toHaveBeenCalledTimes(2);
            await vi.advanceTimersByTimeAsync(0);

            first.resolve(Result.ok(preview({ url: "https://old" })));
            await vi.advanceTimersByTimeAsync(0);

            expect(presenter.vm.previewUrl).toBe("https://a.b/x");
        });

        it("drops an answer that arrives after a context reset", async () => {
            const first = defer<Result<SettingPreview, DomainError>>();
            previewUseCase.mockReturnValueOnce(first.promise);
            presenter.focus();
            presenter.init(input({ context: { modelId: "page" } }));
            first.resolve(Result.ok(preview({ url: "https://old" })));
            await vi.advanceTimersByTimeAsync(0);
            expect(presenter.vm.previewUrl).toBeNull();
            expect(presenter.vm.previewLoading).toBe(false);
        });

        it("context null: focus and edits make no preview", async () => {
            presenter.init(input({ context: null }));
            presenter.focus();
            presenter.setValue("/x");
            await vi.advanceTimersByTimeAsync(2000);
            expect(previewUseCase).not.toHaveBeenCalled();
        });

        it("shows the warnings' messages", async () => {
            previewUseCase.mockResolvedValueOnce(
                Result.ok(
                    preview({
                        warnings: [
                            { code: "a", message: "First." },
                            { code: "b", message: "Second." }
                        ]
                    })
                )
            );
            presenter.focus();
            await vi.advanceTimersByTimeAsync(0);
            expect(presenter.vm.previewWarnings).toEqual(["First.", "Second."]);
        });

        it("shows the text of a failed call", async () => {
            previewUseCase.mockResolvedValueOnce(Result.fail(new DomainError({ message: "boom" })));
            presenter.focus();
            await vi.advanceTimersByTimeAsync(0);
            expect(presenter.vm.previewUrl).toBeNull();
            expect(presenter.vm.previewMessage).toBe("Couldn't load the preview.");
            expect(presenter.vm.previewLine).toBe("Couldn't load the preview.");
        });

        it("a re-focus retries a failed preview of the same value", async () => {
            previewUseCase.mockResolvedValueOnce(Result.fail(new DomainError({ message: "boom" })));
            presenter.focus();
            await vi.advanceTimersByTimeAsync(0);
            presenter.blur();
            presenter.focus();
            await vi.advanceTimersByTimeAsync(0);
            expect(previewUseCase).toHaveBeenCalledTimes(2);
            expect(presenter.vm.previewUrl).toBe("https://a.b/x");
        });

        it("a focus while read only does not stick: after an editable init, focus loads and previews", async () => {
            presenter.init(input({ readOnly: true }));
            presenter.focus();
            presenter.init(input());
            presenter.focus();
            await vi.advanceTimersByTimeAsync(0);
            expect(list).toHaveBeenCalledTimes(1);
            expect(previewUseCase).toHaveBeenCalledTimes(1);
            expect(presenter.vm.showPlaceholders).toBe(true);
        });

        it("an init with readOnly ends the focus visit and closes the menu", () => {
            presenter.focus();
            presenter.setMenuOpen(true);
            presenter.init(input({ readOnly: true }));
            presenter.init(input());
            expect(presenter.vm.showPlaceholders).toBe(false);
            expect(presenter.vm.menuOpen).toBe(false);
        });

        describe.each([
            [
                "invalidTemplate",
                { errors: ["Bad one.", "Bad two."], placeholder: null },
                "Bad one. Bad two."
            ],
            ["invalidTemplate", { errors: [], placeholder: null }, "Couldn't load the preview."],
            [
                "missingValue",
                { errors: [], placeholder: "slug" },
                "{slug} has no value on the preview entry."
            ],
            [
                "noLanguage",
                { errors: [], placeholder: null },
                "This template uses {language}, and this level has no language."
            ],
            [
                "invalidDate",
                { errors: [], placeholder: null },
                "A date in this template can't be formatted."
            ],
            [
                "invalidValue",
                { errors: [], placeholder: null },
                "A value in this template can't be used in a URL."
            ],
            [
                "noEntry",
                { errors: [], placeholder: null },
                "There is no published entry to preview with."
            ],
            ["unsafeUrl", { errors: [], placeholder: null }, "The resulting URL is not safe."]
        ])("reason %s", (reason, extra, text) => {
            it("shows its text", async () => {
                previewUseCase.mockResolvedValueOnce(
                    Result.ok(preview({ url: null, reason, ...extra }))
                );
                presenter.focus();
                await vi.advanceTimersByTimeAsync(0);
                expect(presenter.vm.previewUrl).toBeNull();
                expect(presenter.vm.previewMessage).toBe(text);
            });
        });
    });
});
