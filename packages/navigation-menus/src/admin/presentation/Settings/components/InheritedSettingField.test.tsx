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
import type { SettingChainEntry } from "~/admin/domain/settings/SettingChainEntry.js";
import type { SettingsLevelValues } from "~/admin/domain/settings/SettingsLevelValues.js";
import type { SettingRowVm } from "~/admin/presentation/Settings/SettingRowVm.js";
import { TrailingSlashSettingInput } from "~/admin/settingsFields/TrailingSlashSettingInput.js";
import { InheritedSettingField } from "./InheritedSettingField.js";
import type { InheritedSettingFieldProps } from "./InheritedSettingField.js";

vi.mock("@webiny/icons/keyboard_arrow_down.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/check.svg", () => ({
    ReactComponent: () => <svg data-testid={"check-icon"} />
}));
vi.mock("@webiny/icons/close.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/info.svg", () => ({ ReactComponent: () => null }));

const FakeInput = ({
    value,
    readOnly,
    inherited,
    note,
    label,
    error,
    onChange,
    settingKey
}: SettingInputProps) => (
    <div>
        <span>{label}</span>
        {error ? <span>{error}</span> : null}
        <input
            aria-label={`input ${settingKey}`}
            value={String(value)}
            disabled={readOnly && !inherited}
            readOnly={inherited}
            onChange={event => onChange(event.target.value)}
        />
        <div data-testid={"note"}>{note}</div>
    </div>
);

const level = (name: SettingsLevelValues["level"]): SettingsLevelValues => ({
    level: name,
    language: null,
    values: {}
});

const labelFor = (values: SettingsLevelValues): string => {
    if (values.level === "menu") {
        return "this menu";
    }
    return values.level === "global" ? "site-wide" : "German";
};

const chain: SettingChainEntry[] = [
    { level: level("menu"), key: null, value: undefined, used: false },
    { level: level("global"), key: "baseUrl", value: "https://a.b", used: true }
];

const threeLevelChain: SettingChainEntry[] = [
    { level: level("node"), key: null, value: undefined, used: false },
    ...chain
];

const createRow = (overrides: Partial<SettingRowVm> = {}): SettingRowVm => ({
    key: "baseUrl",
    settingKey: "baseUrl",
    label: "Base URL",
    fieldLabel: "Base URL",
    description: null,
    inheritedDescription: null,
    set: false,
    value: undefined,
    inheritedValue: "https://a.b",
    source: { text: "From site-wide", variant: "neutral-light" },
    actionText: "Override for this menu",
    fallbackText: null,
    chain,
    showChain: false,
    hasNote: true,
    valueLabels: null,
    baseUrl: null,
    trailingSlash: null,
    error: null,
    warnings: [],
    readOnly: false,
    ...overrides
});

const setup = (
    row: SettingRowVm,
    input: React.ComponentType<SettingInputProps> = FakeInput,
    extra: Partial<InheritedSettingFieldProps> = {}
) => {
    const props: InheritedSettingFieldProps = {
        row,
        input,
        context: null,
        levelLabel: labelFor,
        onChange: vi.fn(),
        onSet: vi.fn(),
        onReset: vi.fn(),
        ...extra
    };
    baseRender(
        <AdminUiProvider>
            <InheritedSettingField {...props} />
        </AdminUiProvider>
    );
    return props;
};

describe("InheritedSettingField", () => {
    afterEach(cleanup);

    it("shows an inherited row as a read-only input with the text and the action", () => {
        const props = setup(createRow());
        expect(screen.getByText("From site-wide")).toBeTruthy();
        const input = screen.getByDisplayValue<HTMLInputElement>("https://a.b");
        expect(input.readOnly).toBe(true);
        expect(input.disabled).toBe(false);
        expect(screen.getByTestId("note").textContent).toBe("Override for this menu");
        fireEvent.click(screen.getByRole("button", { name: "Override for this menu" }));
        expect(props.onSet).toHaveBeenCalledWith("baseUrl");
    });

    it("gives the input the row's base URL", () => {
        const input = vi.fn((_props: SettingInputProps) => null);
        setup(createRow({ baseUrl: "https://site.com" }), input);
        expect(input.mock.calls[0][0].baseUrl).toBe("https://site.com");
    });

    it("shows an inherited select value as its option label", () => {
        setup(
            createRow({ key: "trailingSlash", label: "Trailing slash", inheritedValue: "leave" }),
            TrailingSlashSettingInput
        );
        expect(screen.getByText("Keep as built")).toBeTruthy();
        expect(screen.queryByText("leave")).toBeNull();
    });

    it("shows the inherited value source as the description of an inherited row", () => {
        setup(
            createRow({
                key: "trailingSlash",
                label: "Trailing slash",
                description: "Own hint",
                inheritedDescription: "From site-wide: Keep as built",
                inheritedValue: "leave"
            }),
            TrailingSlashSettingInput
        );
        expect(screen.getByText("From site-wide: Keep as built")).toBeTruthy();
        expect(screen.queryByText("Own hint")).toBeNull();
    });

    it("shows an unset inherited value as not set", () => {
        setup(
            createRow({
                key: "trailingSlash",
                label: "Trailing slash",
                inheritedDescription: "From site-wide: not set",
                inheritedValue: undefined
            }),
            TrailingSlashSettingInput
        );
        expect(screen.getByText("From site-wide: not set")).toBeTruthy();
    });

    it("keeps the field description on an owned row", () => {
        setup(
            createRow({
                key: "trailingSlash",
                label: "Trailing slash",
                description: "Own hint",
                inheritedDescription: null,
                set: true,
                value: "leave"
            }),
            TrailingSlashSettingInput
        );
        expect(screen.getByText("Own hint")).toBeTruthy();
    });

    it("renders the given input for a set row and calls onReset from the action", () => {
        const props = setup(
            createRow({
                set: true,
                value: "https://x.y",
                source: { text: "Set for this menu", variant: "accent-light" },
                actionText: "Reset",
                fallbackText: "Site-wide: https://a.b"
            })
        );
        expect(screen.getByText("Set for this menu")).toBeTruthy();
        expect(screen.getByTestId("note").textContent).toBe("Site-wide: https://a.b \u00b7Reset");
        fireEvent.change(screen.getByLabelText("input baseUrl"), { target: { value: "z" } });
        expect(props.onChange).toHaveBeenCalledWith("baseUrl", "z");
        fireEvent.click(screen.getByRole("button", { name: "Reset" }));
        expect(props.onReset).toHaveBeenCalledWith("baseUrl");
    });

    it("gives the input the settings key and reports changes with the row key", () => {
        const props = setup(
            createRow({ key: "entryUrlTemplate", settingKey: "cms.entryUrlTemplate", set: true })
        );
        fireEvent.change(screen.getByLabelText("input cms.entryUrlTemplate"), {
            target: { value: "z" }
        });
        expect(props.onChange).toHaveBeenCalledWith("entryUrlTemplate", "z");
    });

    it("renders a site-wide row without tag or action", () => {
        setup(createRow({ set: true, value: "v", source: null, actionText: null, hasNote: false }));
        expect(screen.queryByRole("button", { name: "Override for this menu" })).toBeNull();
        expect(screen.getByLabelText("input baseUrl")).toBeTruthy();
        expect(screen.getByTestId("note").textContent).toBe("");
    });

    it("hides Why this value? on a two-level chain", () => {
        setup(createRow());
        expect(screen.queryByRole("button", { name: "Why this value?" })).toBeNull();
    });

    it("lists the chain levels with Used on the winner", () => {
        setup(createRow({ chain: threeLevelChain, showChain: true }));
        fireEvent.click(screen.getByRole("button", { name: "Why this value?" }));
        expect(screen.getByText("Site-wide")).toBeTruthy();
        expect(screen.getAllByText("Not set")).toHaveLength(2);
        expect(screen.getByText("https://a.b")).toBeTruthy();
        expect(screen.getAllByText("Used")).toHaveLength(1);
        expect(screen.getAllByTestId("check-icon")).toHaveLength(1);
    });

    it("shows the action as a small ghost button", () => {
        setup(createRow());
        const action = screen.getByRole("button", { name: "Override for this menu" });
        expect(action.className).toContain("bg-transparent");
        expect(action.className).toContain("text-sm");
    });

    it("focuses the field's input when asked and reports it", () => {
        const onFocused = vi.fn();
        setup(createRow({ set: true, value: "v" }), FakeInput, { focus: true, onFocused });
        expect(document.activeElement).toBe(screen.getByLabelText("input baseUrl"));
        expect(onFocused).toHaveBeenCalledTimes(1);
    });

    it("does not focus the input without the request", () => {
        const onFocused = vi.fn();
        setup(createRow({ set: true, value: "v" }), FakeInput, { onFocused });
        expect(document.activeElement).not.toBe(screen.getByLabelText("input baseUrl"));
        expect(onFocused).not.toHaveBeenCalled();
    });

    it("keeps an inherited input read only and disables the action when read only", () => {
        setup(createRow({ readOnly: true }));
        expect(screen.getByLabelText<HTMLInputElement>("input baseUrl").readOnly).toBe(true);
        expect(
            screen.getByRole<HTMLButtonElement>("button", { name: "Override for this menu" })
                .disabled
        ).toBe(true);
    });

    it("disables a set row's input and action when read only", () => {
        setup(createRow({ set: true, value: "v", actionText: "Reset", readOnly: true }));
        expect(screen.getByLabelText<HTMLInputElement>("input baseUrl").disabled).toBe(true);
        expect(screen.getByRole<HTMLButtonElement>("button", { name: "Reset" }).disabled).toBe(
            true
        );
    });

    it("passes an inherited row to the input as read only, for an input that ignores `inherited`", () => {
        const received: SettingInputProps[] = [];
        const CaptureInput = (props: SettingInputProps) => {
            received.push(props);
            return null;
        };
        setup(createRow(), CaptureInput);
        cleanup();
        setup(createRow({ set: true, value: "v", actionText: "Reset" }), CaptureInput);

        expect(received[0].inherited).toBe(true);
        expect(received[0].readOnly).toBe(true);
        expect(received[received.length - 1].inherited).toBe(false);
        expect(received[received.length - 1].readOnly).toBe(false);
    });

    it("shows the error at once and the warnings only while the field has the focus", () => {
        setup(createRow({ error: "Broken.", warnings: ["Careful."] }));
        expect(screen.getByText("Broken.")).toBeTruthy();
        expect(screen.queryByText("Careful.")).toBeNull();
        const input = screen.getByLabelText("input baseUrl");
        fireEvent.focus(input);
        expect(screen.getByText("Careful.")).toBeTruthy();
        fireEvent.blur(input, {
            relatedTarget: screen.getByRole("button", { name: "Override for this menu" })
        });
        expect(screen.getByText("Careful.")).toBeTruthy();
        fireEvent.blur(input, { relatedTarget: document.body });
        expect(screen.queryByText("Careful.")).toBeNull();
    });

    it("shows the warnings of a field focused on request", () => {
        setup(createRow({ set: true, value: "v", warnings: ["Careful."] }), FakeInput, {
            focus: true,
            onFocused: vi.fn()
        });
        expect(screen.getByText("Careful.")).toBeTruthy();
    });

    it("links a site-wide winner to the site-wide settings", () => {
        const onOpenLevel = vi.fn();
        setup(createRow({ chain: threeLevelChain, showChain: true }), FakeInput, { onOpenLevel });
        fireEvent.click(screen.getByRole("button", { name: "Why this value?" }));
        fireEvent.click(screen.getByRole("button", { name: "Open site-wide settings" }));
        expect(onOpenLevel).toHaveBeenCalledWith("global");
    });

    it("links a language winner to that language's settings", () => {
        const onOpenLevel = vi.fn();
        const languageChain: SettingChainEntry[] = [
            { level: level("menu"), key: null, value: undefined, used: false },
            {
                level: { level: "language", language: "de", values: {} },
                key: "baseUrl",
                value: "https://de.b",
                used: true
            },
            { level: level("global"), key: "baseUrl", value: "https://a.b", used: false }
        ];
        setup(createRow({ chain: languageChain, showChain: true }), FakeInput, { onOpenLevel });
        fireEvent.click(screen.getByRole("button", { name: "Why this value?" }));
        fireEvent.click(screen.getByRole("button", { name: "Open German settings" }));
        expect(onOpenLevel).toHaveBeenCalledWith("language:de");
    });

    it("names a language without a name as language in the link", () => {
        const languageChain: SettingChainEntry[] = [
            { level: level("menu"), key: null, value: undefined, used: false },
            {
                level: { level: "language", language: "it", values: {} },
                key: "baseUrl",
                value: "https://it.b",
                used: true
            },
            { level: level("global"), key: "baseUrl", value: "https://a.b", used: false }
        ];
        const codeLabel = (values: SettingsLevelValues): string => values.language ?? "site-wide";
        setup(createRow({ chain: languageChain, showChain: true }), FakeInput, {
            onOpenLevel: vi.fn(),
            levelLabel: codeLabel
        });
        fireEvent.click(screen.getByRole("button", { name: "Why this value?" }));
        expect(screen.getByRole("button", { name: "Open language settings" })).toBeTruthy();
    });

    it("has no link for a menu winner or without the callback", () => {
        const menuChain: SettingChainEntry[] = [
            { level: level("node"), key: null, value: undefined, used: false },
            { level: level("menu"), key: "baseUrl", value: "https://m.b", used: true },
            { level: level("global"), key: "baseUrl", value: "https://a.b", used: false }
        ];
        setup(createRow({ chain: menuChain, showChain: true }), FakeInput, {
            onOpenLevel: vi.fn()
        });
        fireEvent.click(screen.getByRole("button", { name: "Why this value?" }));
        expect(screen.queryByRole("button", { name: /^Open / })).toBeNull();
        cleanup();
        setup(createRow({ chain: threeLevelChain, showChain: true }));
        fireEvent.click(screen.getByRole("button", { name: "Why this value?" }));
        expect(screen.queryByRole("button", { name: "Open site-wide settings" })).toBeNull();
    });

    it("shows a labelled chain value as its label", () => {
        const slashChain: SettingChainEntry[] = [
            { level: level("node"), key: null, value: undefined, used: false },
            { level: level("menu"), key: null, value: undefined, used: false },
            { level: level("global"), key: "trailingSlash", value: "add", used: true }
        ];
        setup(
            createRow({
                key: "trailingSlash",
                chain: slashChain,
                showChain: true,
                valueLabels: { add: "Always add" }
            })
        );
        fireEvent.click(screen.getByRole("button", { name: "Why this value?" }));
        expect(screen.getByText("Always add")).toBeTruthy();
        expect(screen.queryByText("add")).toBeNull();
    });
});
