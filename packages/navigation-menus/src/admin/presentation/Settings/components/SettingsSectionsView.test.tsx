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

const FakeInput = ({ settingKey, value }: SettingInputProps) => (
    <input aria-label={`input ${settingKey}`} value={String(value)} readOnly />
);

const row = (key: string, overrides: Partial<SettingRowVm> = {}): SettingRowVm => ({
    key,
    label: `Label ${key}`,
    description: null,
    set: true,
    value: "v",
    inheritedValue: undefined,
    source: null,
    actionText: null,
    chain: [],
    error: null,
    warnings: [],
    readOnly: false,
    ...overrides
});

const sections = (): SettingsSectionVm[] => [
    { title: "General", rows: [row("baseUrl")], segmentGroups: [] },
    {
        title: "CMS",
        rows: [],
        segmentGroups: [
            {
                prefix: "cms.models",
                label: "Per model",
                error: "Could not load models.",
                items: [
                    {
                        value: "a",
                        label: "Article",
                        setCount: 1,
                        rows: [row("cms.models.a.entryUrlTemplate")]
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

    it("puts the two default patterns side by side in a grid", () => {
        const props: SettingsSectionsViewProps = {
            sections: [
                {
                    title: "CMS URL patterns",
                    rows: [row("cms.entryUrlTemplate"), row("cms.modelUrlTemplate")],
                    segmentGroups: []
                }
            ],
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
        const grid = screen.getByLabelText("input cms.entryUrlTemplate").closest(".grid");
        expect(grid?.className).toContain("md:grid-cols-2");
        expect(grid?.contains(screen.getByLabelText("input cms.modelUrlTemplate"))).toBe(true);
    });

    it("renders the segment group label as a heading", () => {
        setup();
        expect(screen.getByText("Per model")).toBeTruthy();
    });

    it("renders a segment item with its label and set count", () => {
        setup();
        expect(screen.getByText("Article")).toBeTruthy();
        expect(screen.getByText("1 set")).toBeTruthy();
    });

    it("shows the group error with Try again", () => {
        const props = setup();
        expect(screen.getByText("Could not load models.")).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Try again" }));
        expect(props.onRetrySegments).toHaveBeenCalledWith("cms.models");
    });
});
