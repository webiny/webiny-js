// @vitest-environment jsdom
import React from "react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { cleanup } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { render as baseRender } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { AdminUiProvider } from "@webiny/admin-ui";
import type { SettingInputProps } from "~/admin/config/SettingInputProps.js";
import type { SettingRowVm } from "~/admin/presentation/Settings/SettingRowVm.js";
import type { SettingSegmentItemVm } from "~/admin/presentation/Settings/SettingsSectionVm.js";
import type { SettingsSectionVm } from "~/admin/presentation/Settings/SettingsSectionVm.js";
import { SettingsSectionsView } from "./SettingsSectionsView.js";
import type { SettingsSectionsViewProps } from "./SettingsSectionsView.js";
import type { SegmentListProps } from "./SegmentListProps.js";

vi.mock("@webiny/icons/keyboard_arrow_down.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/check.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/chevron_right.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/close.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/info.svg", () => ({ ReactComponent: () => null }));

const FakeInput = ({ settingKey, value, label }: SettingInputProps) => (
    <div>
        <span>{label}</span>
        <input aria-label={`input ${settingKey}`} value={String(value)} readOnly />
    </div>
);

const row = (key: string, overrides: Partial<SettingRowVm> = {}): SettingRowVm => ({
    key,
    settingKey: key,
    label: `Label ${key}`,
    fieldLabel: `Label ${key}`,
    description: null,
    inheritedDescription: null,
    set: true,
    value: "v",
    inheritedValue: undefined,
    source: null,
    actionText: null,
    fallbackText: null,
    chain: [],
    showChain: false,
    hasNote: false,
    valueLabels: null,
    baseUrl: null,
    trailingSlash: null,
    error: null,
    warnings: [],
    readOnly: false,
    ...overrides
});

const sections = (): SettingsSectionVm[] => [
    {
        title: "General",
        rows: [row("baseUrl")],
        segmentGroups: [],
        segmentTotal: 0,
        defaults: null,
        defaultsNote: null
    },
    {
        title: "CMS",
        rows: [],
        segmentTotal: 1,
        defaults: null,
        defaultsNote: null,
        segmentGroups: [
            {
                prefix: "cms.models",
                label: "Per model",
                error: "Could not load models.",
                total: 1,
                items: [
                    {
                        key: "CMS:cms.models:a",
                        value: "a",
                        label: "Article",
                        setCount: 1,
                        summary: {
                            title: "Article",
                            description: "Entry URL /a",
                            ownPattern: true,
                            hasError: false,
                            sourceTag: { text: "Set site-wide", variant: "accent-light" }
                        },
                        rows: [row("cms.models.a.entryUrlTemplate", { label: "Article" })]
                    }
                ]
            }
        ]
    }
];

const setup = () => {
    const props: SettingsSectionsViewProps = {
        sections: sections(),
        inputFor: () => FakeInput,
        contextFor: () => null,
        levelLabel: () => "site-wide",
        onChange: vi.fn(),
        onSet: vi.fn(),
        onReset: vi.fn(),
        onRetrySegments: vi.fn()
    };
    baseRender(
        <AdminUiProvider>
            <SettingsSectionsView {...props} />
        </AdminUiProvider>
    );
    return props;
};

const item = (
    value: string,
    label: string,
    overrides: Partial<SettingSegmentItemVm> = {}
): SettingSegmentItemVm => ({
    key: `Lists:cms.models:${value}`,
    value,
    label,
    setCount: 0,
    summary: {
        title: label,
        description: "Uses defaults",
        ownPattern: false,
        hasError: false,
        sourceTag: { text: "Uses defaults", variant: "neutral-light" }
    },
    rows: [
        row(`cms.models.${value}.entryUrlTemplate`, {
            label: `${label} · Entry URL`,
            fieldLabel: "Entry URL"
        })
    ],
    ...overrides
});

const listSections = (items: SettingSegmentItemVm[], error: string | null = null) => {
    const defaults = item("defaults", "Defaults", {
        key: "Lists:defaults",
        summary: {
            title: "Defaults",
            description: "Entry URL /default",
            ownPattern: true,
            hasError: false,
            sourceTag: { text: "Set site-wide", variant: "accent-light" }
        },
        rows: [
            row("cms.defaults.entryUrlTemplate", { label: "Entry URL", fieldLabel: "Entry URL" })
        ]
    });
    const section: SettingsSectionVm = {
        title: "Lists",
        rows: defaults.rows,
        segmentTotal: items.length,
        defaults,
        defaultsNote: "Each model shows its own preview.",
        segmentGroups: [
            {
                prefix: "cms.models",
                label: "Per model",
                error,
                total: items.length,
                items
            }
        ]
    };
    return [section];
};

interface ListOptions {
    items?: SettingSegmentItemVm[];
    contextFor?(key: string): Record<string, unknown> | null;
    inputFor?(key: string): React.ComponentType<SettingInputProps>;
    segmentList?: Partial<SegmentListProps>;
    error?: string | null;
}

const setupList = (options: ListOptions = {}) => {
    const segmentList: SegmentListProps = {
        canEdit: true,
        openKey: null,
        filter: "all",
        search: "",
        onOpen: vi.fn(),
        onDone: vi.fn(),
        onCancel: vi.fn(),
        onUseDefaults: vi.fn(),
        onFilter: vi.fn(),
        onSearch: vi.fn(),
        ...options.segmentList
    };
    const items = options.items ?? [item("b", "Blog"), item("a", "Article")];
    const props: SettingsSectionsViewProps = {
        sections: listSections(items, options.error ?? null),
        inputFor: options.inputFor ?? (() => FakeInput),
        contextFor: options.contextFor ?? (() => null),
        levelLabel: () => "site-wide",
        onChange: vi.fn(),
        onSet: vi.fn(),
        onReset: vi.fn(),
        onRetrySegments: vi.fn(),
        segmentList
    };
    baseRender(
        <AdminUiProvider>
            <SettingsSectionsView {...props} />
        </AdminUiProvider>
    );
    return segmentList;
};

/** The closest ancestor matching the selector, which the test expects to exist. */
const closestOf = (element: HTMLElement, selector: string): HTMLElement => {
    const found = element.closest<HTMLElement>(selector);
    if (!found) {
        throw new Error(`No element matches ${selector}.`);
    }
    return found;
};

/** The parent element, which the test expects to exist. */
const parentOf = (element: HTMLElement): HTMLElement => {
    const parent = element.parentElement;
    if (!parent) {
        throw new Error("The element has no parent.");
    }
    return parent;
};

describe("SettingsSectionsView", () => {
    afterEach(cleanup);

    it("renders section titles and plain rows", () => {
        setup();
        expect(screen.getByText("General")).toBeTruthy();
        expect(screen.getByText("CMS")).toBeTruthy();
        expect(screen.getByLabelText("input baseUrl")).toBeTruthy();
    });

    it("stacks a separator and its first field at gap-sm, and the sections at gap-lg", () => {
        setup();
        const header = closestOf(screen.getByText("General"), ".gap-xs");
        const section = parentOf(header);
        expect(section.className).toContain("gap-sm");
        expect(section.contains(screen.getByLabelText("input baseUrl"))).toBe(true);
        expect(section.parentElement?.className).toContain("gap-lg");
    });

    it("renders each section title as the label of a separator", () => {
        setup();
        const separator = screen.getByText("General").parentElement;
        expect(separator?.querySelector("[data-orientation='horizontal']")).not.toBeNull();
    });

    const renderRows = (keys: string[], half: string[]) => {
        baseRender(
            <AdminUiProvider>
                <SettingsSectionsView
                    sections={[
                        {
                            title: "S",
                            rows: keys.map(key => row(key)),
                            segmentGroups: [],
                            segmentTotal: 0,
                            defaults: null,
                            defaultsNote: null
                        }
                    ]}
                    inputFor={() => FakeInput}
                    contextFor={() => null}
                    levelLabel={() => "site-wide"}
                    onChange={vi.fn()}
                    onSet={vi.fn()}
                    onReset={vi.fn()}
                    onRetrySegments={vi.fn()}
                    columnsFor={key => (half.includes(key) ? "half" : null)}
                />
            </AdminUiProvider>
        );
    };
    /** The child of the section's column that holds the row: the row itself, or its shared line. */
    const lineOf = (key: string): Element | null => {
        const column = screen.getByText("S").closest(".gap-sm")?.querySelector(":scope > .gap-lg");
        let element: Element | null = screen.getByLabelText(`input ${key}`);
        while (element && element.parentElement !== column) {
            element = element.parentElement;
        }
        return element;
    };
    const inputsIn = (element: Element | null): number =>
        element?.querySelectorAll("input").length ?? 0;
    /** How many elements lie between the row's input and its line. */
    const depthOf = (key: string): number => {
        const line = lineOf(key);
        let depth = 0;
        let element: Element | null = screen.getByLabelText(`input ${key}`);
        while (element && element !== line) {
            element = element.parentElement;
            depth += 1;
        }
        return depth;
    };

    it("puts consecutive half rows side by side on one line, in order", () => {
        renderRows(["a", "b", "c"], ["b", "c"]);
        const line = lineOf("b");
        expect(lineOf("c")).toBe(line);
        expect(inputsIn(line)).toBe(2);
        expect(line?.querySelectorAll("input")[0]).toBe(screen.getByLabelText("input b"));
        expect(inputsIn(lineOf("a"))).toBe(1);
        expect(depthOf("b")).toBe(depthOf("a") + 1);
    });

    it("renders a single half row at full width", () => {
        renderRows(["a", "b"], ["b"]);
        expect(lineOf("b")).not.toBe(lineOf("a"));
        expect(depthOf("b")).toBe(depthOf("a"));
    });

    it("renders a model's rows as plain fields labelled by the model, without an accordion", () => {
        setup();
        expect(screen.getByLabelText("input cms.models.a.entryUrlTemplate")).toBeTruthy();
        expect(screen.getByText("Article")).toBeTruthy();
        expect(screen.queryByText("Per model")).toBeNull();
        expect(screen.queryByText("1 set")).toBeNull();
    });

    it("shows the group error with Try again", () => {
        const props = setup();
        expect(screen.getByText("Could not load models.")).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Try again" }));
        expect(props.onRetrySegments).toHaveBeenCalledWith("cms.models");
    });

    describe("with a segment list", () => {
        it("lists Defaults first, then the items in the given order, all closed", () => {
            setupList();
            const titles = screen.getAllByRole("button").map(button => button.textContent ?? "");
            const defaultsAt = titles.findIndex(text => text.includes("Defaults"));
            const blogAt = titles.findIndex(text => text.includes("Blog"));
            expect(defaultsAt).toBeGreaterThanOrEqual(0);
            expect(defaultsAt).toBeLessThan(blogAt);
            expect(screen.queryByLabelText("input cms.models.b.entryUrlTemplate")).toBeNull();
            expect(screen.queryByLabelText("input cms.defaults.entryUrlTemplate")).toBeNull();
        });

        it("shows each summary and source tag", () => {
            setupList();
            expect(screen.getByText("Entry URL /default")).toBeTruthy();
            expect(screen.getByText("Set site-wide")).toBeTruthy();
            expect(screen.getAllByText("Uses defaults").length).toBeGreaterThanOrEqual(4);
        });

        it("shows the destructive tag on an item with an error", () => {
            setupList({
                items: [
                    item("a", "Article", {
                        summary: {
                            title: "Article",
                            description: "Not a valid URL",
                            ownPattern: true,
                            hasError: true,
                            sourceTag: { text: "Fix errors", variant: "destructive-light" }
                        }
                    })
                ]
            });
            expect(screen.getByText("Fix errors")).toBeTruthy();
            expect(screen.getByText("Not a valid URL")).toBeTruthy();
        });

        it("opens an item through onOpen and calls onDone when its trigger is clicked open", () => {
            const closed = setupList();
            fireEvent.click(screen.getByText("Blog"));
            expect(closed.onOpen).toHaveBeenCalledWith("Lists:cms.models:b");
            cleanup();
            const open = setupList({ segmentList: { openKey: "Lists:cms.models:b" } });
            fireEvent.click(screen.getByText("Blog"));
            expect(open.onDone).toHaveBeenCalled();
        });

        it("renders the open item's inputs with the plain field label, and no input for closed ones", () => {
            setupList({ segmentList: { openKey: "Lists:cms.models:b" } });
            expect(screen.getByLabelText("input cms.models.b.entryUrlTemplate")).toBeTruthy();
            expect(screen.getByText("Entry URL")).toBeTruthy();
            expect(screen.queryByText("Blog · Entry URL")).toBeNull();
            expect(screen.queryByLabelText("input cms.models.a.entryUrlTemplate")).toBeNull();
        });

        it("shows the defaults note in the open Defaults item only", () => {
            setupList({ segmentList: { openKey: "Lists:defaults" } });
            expect(screen.getByText("Each model shows its own preview.")).toBeTruthy();
            cleanup();
            setupList({ segmentList: { openKey: "Lists:cms.models:b" } });
            expect(screen.queryByText("Each model shows its own preview.")).toBeNull();
        });

        it("gives the Defaults item's fields no preview context, a model item's its own", () => {
            const contexts: Record<string, Record<string, unknown> | null> = {};
            const RecordingInput = ({ settingKey, context }: SettingInputProps) => {
                contexts[settingKey] = context;
                return null;
            };
            const options: ListOptions = {
                contextFor: () => ({ modelId: "x" }),
                inputFor: () => RecordingInput
            };
            setupList({ ...options, segmentList: { openKey: "Lists:defaults" } });
            expect(contexts["cms.defaults.entryUrlTemplate"]).toBeNull();
            cleanup();
            setupList({ ...options, segmentList: { openKey: "Lists:cms.models:b" } });
            expect(contexts["cms.models.b.entryUrlTemplate"]).toEqual({ modelId: "x" });
        });

        it("shows Cancel and Done in the footer and calls them", () => {
            const list = setupList({ segmentList: { openKey: "Lists:cms.models:b" } });
            fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
            fireEvent.click(screen.getByRole("button", { name: "Done" }));
            expect(list.onCancel).toHaveBeenCalled();
            expect(list.onDone).toHaveBeenCalled();
        });

        it("shows 'Use defaults for <title>' only with own values", () => {
            const list = setupList({
                items: [item("b", "Blog", { setCount: 1 })],
                segmentList: { openKey: "Lists:cms.models:b" }
            });
            fireEvent.click(screen.getByRole("button", { name: "Use defaults for Blog" }));
            expect(list.onUseDefaults).toHaveBeenCalled();
            cleanup();
            setupList({ segmentList: { openKey: "Lists:cms.models:b" } });
            expect(screen.queryByRole("button", { name: /Use defaults for/ })).toBeNull();
        });

        it("hides 'Use defaults for' without edit permission", () => {
            setupList({
                items: [item("b", "Blog", { setCount: 1 })],
                segmentList: { openKey: "Lists:cms.models:b", canEdit: false }
            });
            expect(screen.queryByRole("button", { name: /Use defaults for/ })).toBeNull();
            expect(screen.getByRole("button", { name: "Cancel" })).toBeTruthy();
        });

        it("never shows 'Use defaults for' on Defaults", () => {
            setupList({ segmentList: { openKey: "Lists:defaults" } });
            expect(screen.getByLabelText("input cms.defaults.entryUrlTemplate")).toBeTruthy();
            expect(screen.queryByRole("button", { name: /Use defaults for/ })).toBeNull();
        });

        const many = () =>
            ["a", "b", "c", "d", "e", "f"].map(value => item(value, `Model ${value}`));

        it("shows the toolbar only above five items", () => {
            setupList({ items: many().slice(0, 5) });
            expect(screen.queryByPlaceholderText("Filter 5 items")).toBeNull();
            cleanup();
            setupList({ items: many() });
            expect(screen.getByPlaceholderText("Filter 6 items")).toBeTruthy();
        });

        it("keeps the toolbar when the shown items drop to five or fewer", () => {
            const props: SettingsSectionsViewProps = {
                sections: listSections(many().slice(0, 2)),
                inputFor: () => FakeInput,
                contextFor: () => null,
                levelLabel: () => "site-wide",
                onChange: vi.fn(),
                onSet: vi.fn(),
                onReset: vi.fn(),
                onRetrySegments: vi.fn(),
                segmentList: {
                    canEdit: true,
                    openKey: null,
                    filter: "own",
                    search: "",
                    onOpen: vi.fn(),
                    onDone: vi.fn(),
                    onCancel: vi.fn(),
                    onUseDefaults: vi.fn(),
                    onFilter: vi.fn(),
                    onSearch: vi.fn()
                }
            };
            props.sections[0].segmentTotal = 6;
            baseRender(
                <AdminUiProvider>
                    <SettingsSectionsView {...props} />
                </AdminUiProvider>
            );
            expect(screen.getByPlaceholderText("Filter 6 items")).toBeTruthy();
        });

        it("labels the filter Show and aligns the toolbar row to the end", () => {
            setupList({ items: many() });
            expect(screen.getByText("Show")).toBeTruthy();
            const row = screen.getByPlaceholderText("Filter 6 items").closest(".flex.items-end");
            expect(row).not.toBeNull();
        });

        it("keeps the hint and the separator in one tight stack", () => {
            setupList();
            const hint = screen.getByText(
                "Items use the defaults unless they have their own pattern"
            );
            expect(hint.className).toContain("text-neutral-strong");
            const stack = parentOf(hint);
            expect(stack.className).toContain("flex-col");
            expect(stack.className).toContain("gap-xs");
            expect(stack.querySelector("[role='none']")).not.toBeNull();
        });

        it("sends search and filter changes", () => {
            const list = setupList({ items: many() });
            fireEvent.change(screen.getByPlaceholderText("Filter 6 items"), {
                target: { value: "bl" }
            });
            expect(list.onSearch).toHaveBeenCalledWith("bl");
            fireEvent.click(screen.getByText("Own pattern"));
            expect(list.onFilter).toHaveBeenCalledWith("own");
        });

        it("shows the group error above the toolbar", () => {
            setupList({ items: many(), error: "Could not load models." });
            const alert = screen.getByText("Could not load models.");
            const toolbar = screen.getByPlaceholderText("Filter 6 items");
            const position = alert.compareDocumentPosition(toolbar);
            expect(position & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        });

        it("renders a section without segment groups flat even with a segment list", () => {
            const base = setupList();
            expect(base).toBeTruthy();
            cleanup();
            baseRender(
                <AdminUiProvider>
                    <SettingsSectionsView
                        sections={sections().slice(0, 1)}
                        inputFor={() => FakeInput}
                        contextFor={() => null}
                        levelLabel={() => "site-wide"}
                        onChange={vi.fn()}
                        onSet={vi.fn()}
                        onReset={vi.fn()}
                        onRetrySegments={vi.fn()}
                        segmentList={base}
                    />
                </AdminUiProvider>
            );
            expect(screen.getByLabelText("input baseUrl")).toBeTruthy();
        });

        it("renders the separators without the accent variant", () => {
            setupList();
            const line = screen.getByText("Lists").nextElementSibling;
            expect(line?.className).toContain("bg-neutral-dimmed");
            expect(line?.className).not.toContain("bg-primary");
        });
    });
});
