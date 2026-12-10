// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render as baseRender, screen } from "@testing-library/react";
import { AdminUiProvider } from "@webiny/admin-ui";
import type { SettingInputProps } from "~/admin/config/SettingInputProps.js";
import type { SettingRowVm } from "../SettingRowVm.js";
import type { SettingsSectionVm } from "../SettingsSectionVm.js";
import { SettingsSectionsView } from "./SettingsSectionsView.js";
import type { SettingsSectionsViewProps } from "./SettingsSectionsView.js";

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
    label: `Label ${key}`,
    fieldLabel: `Label ${key}`,
    description: null,
    set: true,
    value: "v",
    inheritedValue: undefined,
    source: null,
    actionText: null,
    fallbackText: null,
    chain: [],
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
        defaults: null
    },
    {
        title: "CMS",
        rows: [],
        segmentTotal: 1,
        defaults: null,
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
                            description: "Entry URL template /a",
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

describe("SettingsSectionsView", () => {
    afterEach(cleanup);

    it("renders section titles and plain rows", () => {
        setup();
        expect(screen.getByText("General")).toBeTruthy();
        expect(screen.getByText("CMS")).toBeTruthy();
        expect(screen.getByLabelText("input baseUrl")).toBeTruthy();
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
                            defaults: null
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
        const column = screen.getByText("S").parentElement?.parentElement ?? null;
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
});
