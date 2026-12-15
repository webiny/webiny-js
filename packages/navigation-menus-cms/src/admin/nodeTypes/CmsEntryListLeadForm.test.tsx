// @vitest-environment jsdom
import React from "react";
import { afterEach } from "vitest";
import { beforeAll } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { act } from "@testing-library/react";
import { cleanup } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { waitFor } from "@testing-library/react";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { DiContainerProvider } from "@webiny/app";
// Keep after `@webiny/app` (see CmsModelForm.test.tsx).
import { AdminUiProvider } from "@webiny/admin-ui";
import type { NodeDataFormProps } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";
import { DescribeNodeTypeUseCase } from "@webiny/navigation-menus/admin/features/DescribeNodeType/abstractions/index.js";
import { ModelOptionsPresenterFeature } from "~/admin/presentation/ModelOptions/feature.js";
import { CmsEntryListLeadForm } from "./CmsEntryListLeadForm.js";

// No SVG transform in the test runner.
vi.mock("@webiny/icons/keyboard_arrow_down.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/keyboard_arrow_up.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/check.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/search.svg", () => ({ ReactComponent: () => null }));

interface ISetupOptions {
    data?: Record<string, unknown>;
    errors?: Record<string, string>;
    readOnly?: boolean;
}

interface ISetup {
    onChange: ReturnType<typeof vi.fn>;
    describe: ReturnType<typeof vi.fn>;
}

const MODELS = {
    models: [
        { modelId: "article", name: "Article" },
        { modelId: "product", name: "Product" }
    ]
};

const STORED = {
    modelId: "article",
    where: { title_contains: "a" },
    sort: ["title_ASC"],
    limit: 10
};

beforeAll(() => {
    globalThis.ResizeObserver ??= class {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
    };
    Element.prototype.scrollIntoView ??= () => undefined;
});

afterEach(() => {
    cleanup();
});

/** Only the model options are registered: the lead form must resolve no list form presenter. */
const setup = (options: ISetupOptions = {}): ISetup => {
    const container = new Container();
    const describe = vi.fn(async () => Result.ok(MODELS));
    container.registerInstance(DescribeNodeTypeUseCase, {
        execute: describe
    } as unknown as DescribeNodeTypeUseCase.Interface);
    ModelOptionsPresenterFeature.register(container);
    const onChange = vi.fn();
    const data = options.data ?? STORED;
    const props: NodeDataFormProps = {
        node: { id: "n1", type: "cmsEntryList", data, extensions: {}, children: [] },
        data,
        onChange,
        errors: options.errors ?? {},
        readOnly: options.readOnly ?? false,
        language: null,
        onTargetTitle: () => undefined,
        languageLabel: (code: string | null) => code ?? "Any language",
        onKeep: () => undefined,
        kept: null,
        showUnfinished: false,
        saveAttempt: 0
    };
    render(
        <AdminUiProvider>
            <DiContainerProvider container={container}>
                <CmsEntryListLeadForm {...props} />
            </DiContainerProvider>
        </AdminUiProvider>
    );
    return { onChange, describe };
};

const modelSelect = (): HTMLButtonElement =>
    screen.getByRole("combobox", { name: /Model/ }) as HTMLButtonElement;

const pickModel = async (label: string): Promise<void> => {
    await waitFor(() => expect(modelSelect().disabled).toBe(false));
    act(() => {
        fireEvent.keyDown(modelSelect(), { key: "Enter" });
    });
    const option = await screen.findByRole("option", { name: label });
    act(() => {
        fireEvent.keyDown(option, { key: "Enter" });
    });
};

describe("CmsEntryListLeadForm", () => {
    it("shows the stored model and reads only the model options", async () => {
        const { describe } = setup();

        await waitFor(() => expect(modelSelect().textContent).toContain("Article"));
        expect(describe.mock.calls).toEqual([["cmsModel"]]);
    });

    it("writes the full next data for a new model", async () => {
        const { onChange } = setup();

        await pickModel("Product");

        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenLastCalledWith({
            modelId: "product",
            sort: ["firstPublishedOn_DESC"],
            limit: 10
        });
    });

    it("writes nothing for the same model", async () => {
        const { onChange } = setup();

        await pickModel("Article");

        expect(onChange).not.toHaveBeenCalled();
    });

    it("shows the modelId error from its props", async () => {
        setup({ data: { sort: ["firstPublishedOn_DESC"] }, errors: { modelId: "Pick a model." } });

        expect(await screen.findByText("Pick a model.")).toBeTruthy();
    });

    it("marks the model select as the modelId field, the first a rejected save can focus", async () => {
        setup({ errors: { modelId: "Pick a model." } });

        const wrapper = modelSelect().closest("[data-node-field]");
        expect(wrapper?.getAttribute("data-node-field")).toBe("modelId");
        expect(wrapper?.querySelector("input,textarea,[role=combobox]")).toBe(modelSelect());
    });

    it("is disabled when read-only", async () => {
        setup({ readOnly: true });

        await waitFor(() => expect(modelSelect().textContent).toContain("Article"));
        expect(modelSelect().disabled).toBe(true);
    });
});
