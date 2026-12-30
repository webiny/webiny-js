/**
 * @vitest-environment jsdom
 */
import React from "react";
import { cleanup } from "@testing-library/react";
import { render } from "@testing-library/react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { CompositionProvider } from "@webiny/react-composition";
import type { FormModel } from "@webiny/app-admin";
import { FormFieldSlot } from "@webiny/app-admin/features/formModel/FormFieldSlot.js";
import { EntryDiff } from "~/domain/contentEntry/diff/index.js";
import type { CmsModelField } from "~/types.js";
import { CompareFieldSlot } from "./CompareFieldSlot.js";
import { useMarkOwner } from "./MarkOwner.js";

const state = vi.hoisted(() => ({ context: null as unknown }));

vi.mock("./CompareHighlightContext.js", () => ({ useCompareHighlight: () => state.context }));

const modelFields = ["rating", "same"].map(fieldId => {
    return { id: fieldId, fieldId, type: "number", label: fieldId };
}) as unknown as CmsModelField[];

const compare = (changedOnly: boolean) => {
    state.context = {
        diff: EntryDiff.compare(modelFields, { rating: 1, same: 1 }, { rating: 2, same: 1 }),
        side: "current",
        changedOnly,
        anchorKey: (path: string) => path
    };
};

const Slot = ({ path, children }: { path: string; children: React.ReactNode }) => (
    <CompositionProvider>
        <CompareFieldSlot />
        <FormFieldSlot field={{ scopedName: path, type: "number" } as FormModel.FieldVM}>
            {children}
        </FormFieldSlot>
    </CompositionProvider>
);

const bars = (container: HTMLElement) => container.querySelectorAll("[data-compare-bar]").length;

describe("CompareFieldSlot", () => {
    afterEach(() => {
        cleanup();
        state.context = null;
    });

    it("marks a changed field whose renderer is a plain component", () => {
        compare(false);
        const { container } = render(<Slot path={"rating"}>{<button>{"2"}</button>}</Slot>);
        expect(bars(container)).toBe(1);
        expect(container.querySelector("[data-compare-anchor]")).not.toBeNull();
    });

    it("shows a changed plain component with only the changes on, and leaves out an unchanged one", () => {
        compare(true);
        const changed = render(<Slot path={"rating"}>{<button>{"2"}</button>}</Slot>);
        expect(changed.container.querySelector("[data-compare-field=rating] button")).toBeTruthy();
        const same = render(<Slot path={"same"}>{<button>{"1"}</button>}</Slot>);
        expect(same.container.querySelector("button")).toBeNull();
    });

    it("leaves the marks to a field that has its own", () => {
        const Owner = () => {
            useMarkOwner(true);
            return <button>{"2"}</button>;
        };
        compare(false);
        const { container } = render(<Slot path={"rating"}>{<Owner />}</Slot>);
        expect(bars(container)).toBe(0);
        expect(container.querySelector("[data-compare-anchor]")).toBeNull();
    });

    it("marks nothing where the renderer draws nothing", () => {
        compare(false);
        const { container } = render(<Slot path={"rating"}>{null}</Slot>);
        expect(bars(container)).toBe(0);
    });

    it("renders the field alone outside compare mode", () => {
        const { container } = render(<Slot path={"rating"}>{<button>{"2"}</button>}</Slot>);
        expect(container.innerHTML).toBe("<button>2</button>");
    });
});
