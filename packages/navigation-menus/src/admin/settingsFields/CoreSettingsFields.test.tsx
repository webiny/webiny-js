// @vitest-environment jsdom
import React from "react";
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { afterEach } from "vitest";
import { render as baseRender } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { cleanup } from "@testing-library/react";
import { waitFor } from "@testing-library/react";
import { act } from "@testing-library/react";
import { AdminUiProvider } from "@webiny/admin-ui";
import { CompositionProvider } from "@webiny/app";
import { NavigationMenusWithConfig } from "~/admin/config/NavigationMenusConfig.js";
import { useNavigationMenusConfig } from "~/admin/config/useNavigationMenusConfig.js";
import type { NavigationMenusConfigData } from "~/admin/config/types.js";
import type { SettingInputProps } from "~/admin/config/SettingInputProps.js";
import { CoreSettingsFields } from "./CoreSettingsFields.js";
import { TextSettingInput } from "./TextSettingInput.js";
import { TrailingSlashSettingInput } from "./TrailingSlashSettingInput.js";

vi.mock("@webiny/icons/keyboard_arrow_down.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/check.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/chevron_right.svg", () => ({ ReactComponent: () => null }));

Element.prototype.scrollIntoView = vi.fn();

const createProps = (overrides: Partial<SettingInputProps> = {}): SettingInputProps => ({
    settingKey: "trailingSlash",
    label: "Trailing slash",
    description: null,
    value: "leave",
    error: null,
    readOnly: false,
    inherited: false,
    note: null,
    context: null,
    baseUrl: null,
    onChange: vi.fn(),
    ...overrides
});

const render = (ui: React.ReactElement) => baseRender(<AdminUiProvider>{ui}</AdminUiProvider>);

describe("CoreSettingsFields", () => {
    afterEach(cleanup);

    it("registers baseUrl and trailingSlash", async () => {
        let result: NavigationMenusConfigData | undefined;
        const Probe = () => {
            result = useNavigationMenusConfig();
            return null;
        };
        baseRender(
            <CompositionProvider>
                <CoreSettingsFields />
                <NavigationMenusWithConfig>
                    <Probe />
                </NavigationMenusWithConfig>
            </CompositionProvider>
        );
        await waitFor(() => expect(result).toBeDefined());
        const [baseUrl, trailingSlash] = result!.settingsFields;
        expect(result!.settingsFields.map(f => f.key)).toEqual(["baseUrl", "trailingSlash"]);
        expect(baseUrl.input).toBe(TextSettingInput);
        expect(trailingSlash.input).toBe(TrailingSlashSettingInput);
        expect(trailingSlash.emptyValue).toBe("leave");
        expect(trailingSlash.valueLabels).toEqual({
            leave: "Keep as built",
            add: "Always add",
            remove: "Always remove"
        });
        expect(baseUrl.valueLabels).toBeUndefined();
    });

    it("TextSettingInput writes strings and disables when read-only", () => {
        const props = createProps({ settingKey: "baseUrl", label: "Base URL", value: "a" });
        const { rerender } = render(<TextSettingInput {...props} />);
        fireEvent.change(screen.getByDisplayValue("a"), { target: { value: "b" } });
        expect(props.onChange).toHaveBeenCalledWith("b");
        rerender(
            <AdminUiProvider>
                <TextSettingInput {...props} readOnly />
            </AdminUiProvider>
        );
        expect(screen.getByDisplayValue<HTMLInputElement>("a").disabled).toBe(true);
    });

    it("TrailingSlashSettingInput offers three options and writes the value", async () => {
        const props = createProps();
        render(<TrailingSlashSettingInput {...props} />);
        const select = screen.getByRole("combobox", { name: /Trailing slash/ });
        expect(select.textContent).toContain("Keep as built");
        act(() => {
            fireEvent.keyDown(select, { key: "Enter" });
        });
        expect(await screen.findByRole("option", { name: "Keep as built" })).toBeTruthy();
        expect(screen.getByRole("option", { name: "Always remove" })).toBeTruthy();
        act(() => {
            fireEvent.keyDown(screen.getByRole("option", { name: "Always add" }), {
                key: "Enter"
            });
        });
        expect(props.onChange).toHaveBeenCalledWith("add");
    });
});
