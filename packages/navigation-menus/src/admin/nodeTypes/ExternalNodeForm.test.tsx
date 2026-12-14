// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render as baseRender, screen, fireEvent, cleanup } from "@testing-library/react";
import { AdminUiProvider } from "@webiny/admin-ui";
import { ExternalNodeForm } from "./ExternalNodeForm.js";
import type { NodeDataFormProps } from "~/admin/config/NodeDataFormProps.js";

const createProps = (overrides: Partial<NodeDataFormProps> = {}): NodeDataFormProps => ({
    node: { id: "n1", type: "external", data: {}, extensions: {}, children: [] },
    data: { url: "https://webiny.com", other: 1 },
    onChange: vi.fn(),
    errors: {},
    readOnly: false,
    language: null,
    onTargetTitle: vi.fn(),
    languageLabel: (code: string | null) => code ?? "Any language",
    onKeep: () => undefined,
    kept: null,
    showUnfinished: false,
    saveAttempt: 0,
    ...overrides
});

const render = (ui: React.ReactElement) => baseRender(<AdminUiProvider>{ui}</AdminUiProvider>);

describe("ExternalNodeForm", () => {
    afterEach(cleanup);

    it("renders the url value", () => {
        render(<ExternalNodeForm {...createProps()} />);
        expect(screen.getByDisplayValue("https://webiny.com")).toBeTruthy();
    });

    it("calls onChange with the new url and keeps the other data keys", () => {
        const props = createProps();
        render(<ExternalNodeForm {...props} />);
        fireEvent.change(screen.getByDisplayValue("https://webiny.com"), {
            target: { value: "https://example.com" }
        });
        expect(props.onChange).toHaveBeenCalledWith({ url: "https://example.com", other: 1 });
    });

    it("shows the url error", () => {
        render(<ExternalNodeForm {...createProps({ errors: { url: "Invalid URL" } })} />);
        expect(screen.getByText("Invalid URL")).toBeTruthy();
    });

    it("is disabled when read-only", () => {
        render(<ExternalNodeForm {...createProps({ readOnly: true })} />);
        expect((screen.getByDisplayValue("https://webiny.com") as HTMLInputElement).disabled).toBe(
            true
        );
    });
});
