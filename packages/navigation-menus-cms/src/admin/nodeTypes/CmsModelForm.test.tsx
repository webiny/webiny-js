// @vitest-environment jsdom
import React from "react";
import { useCallback } from "react";
import { useState } from "react";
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
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { DiContainerProvider } from "@webiny/app";
/*
 * Keep after `@webiny/app`: imported earlier, the runner resolved it to admin-ui's `dist` while the
 * form's controls came from `src`, so the controls found no provider.
 */
import { AdminUiProvider } from "@webiny/admin-ui";
import type { NodeDataFormProps } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";
import { DescribeNodeTypeUseCase } from "@webiny/navigation-menus/admin/features/DescribeNodeType/abstractions/index.js";
import { ModelOptionsPresenterFeature } from "~/admin/presentation/ModelOptions/feature.js";
import { CmsModelForm } from "./CmsModelForm.js";

// No SVG transform in the test runner.
vi.mock("@webiny/icons/check.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/close.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/info.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/warning.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/error.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/keyboard_arrow_down.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/keyboard_arrow_up.svg", () => ({ ReactComponent: () => null }));

type DescribeResult = Result<unknown, DomainError>;

interface ISetupOptions {
    data?: Record<string, unknown>;
    errors?: Record<string, string>;
    readOnly?: boolean;
    describe?: DescribeResult;
}

interface ISetup {
    onChange: ReturnType<typeof vi.fn>;
    onTargetTitle: ReturnType<typeof vi.fn>;
}

interface IHarnessProps {
    initial: Record<string, unknown>;
    errors: Record<string, string>;
    readOnly: boolean;
    onChange: NodeDataFormProps["onChange"];
    onTargetTitle: (title: string | null) => void;
}

const MODELS = {
    models: [
        { modelId: "article", name: "Article" },
        { modelId: "product", name: "Product" }
    ]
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

/** Feeds every change back as the next props, as the editor does. */
const Harness = (props: IHarnessProps) => {
    const [data, setData] = useState(props.initial);
    const { onChange: report } = props;
    const onChange = useCallback(
        (...args: Parameters<NodeDataFormProps["onChange"]>) => {
            setData(args[0]);
            report(...args);
        },
        [report]
    );
    const formProps: NodeDataFormProps = {
        node: { id: "n1", type: "cmsModel", data, extensions: {}, children: [] },
        data,
        onChange,
        errors: props.errors,
        readOnly: props.readOnly,
        language: null,
        onTargetTitle: props.onTargetTitle,
        languageLabel: (code: string | null) => code ?? "Any language",
        onKeep: () => undefined,
        kept: null,
        showUnfinished: false,
        saveAttempt: 0
    };
    return <CmsModelForm {...formProps} />;
};

const setup = (options: ISetupOptions = {}): ISetup => {
    const container = new Container();
    container.registerInstance(DescribeNodeTypeUseCase, {
        execute: async () => options.describe ?? Result.ok(MODELS)
    } as unknown as DescribeNodeTypeUseCase.Interface);
    ModelOptionsPresenterFeature.register(container);
    const onChange = vi.fn();
    const onTargetTitle = vi.fn();
    render(
        <AdminUiProvider>
            <DiContainerProvider container={container}>
                <Harness
                    initial={options.data ?? {}}
                    errors={options.errors ?? {}}
                    readOnly={options.readOnly ?? false}
                    onChange={onChange}
                    onTargetTitle={onTargetTitle}
                />
            </DiContainerProvider>
        </AdminUiProvider>
    );
    return { onChange, onTargetTitle };
};

const modelSelect = (): HTMLButtonElement =>
    screen.getByRole<HTMLButtonElement>("combobox", { name: /Model/ });

const openModels = async (): Promise<void> => {
    await waitFor(() => expect(modelSelect().disabled).toBe(false));
    act(() => {
        fireEvent.keyDown(modelSelect(), { key: "Enter" });
    });
    await screen.findAllByRole("option");
};

const pickModel = async (label: string): Promise<void> => {
    await openModels();
    const option = screen.getByRole("option", { name: label });
    act(() => {
        fireEvent.keyDown(option, { key: "Enter" });
    });
};

describe("CmsModelForm", () => {
    it("lists the described models", async () => {
        setup();
        await openModels();

        expect(screen.getByRole("option", { name: "Article" })).toBeTruthy();
        expect(screen.getByRole("option", { name: "Product" })).toBeTruthy();
    });

    it("stores the picked model and reports its name", async () => {
        const { onChange, onTargetTitle } = setup();
        await waitFor(() => expect(onTargetTitle).toHaveBeenLastCalledWith(null));

        await pickModel("Product");

        expect(onChange).toHaveBeenLastCalledWith({ modelId: "product" }, "Product");
        await waitFor(() => expect(onTargetTitle).toHaveBeenLastCalledWith("Product"));
    });

    it("reports the stored model's name", async () => {
        const { onTargetTitle } = setup({ data: { modelId: "article" } });

        await waitFor(() => expect(onTargetTitle).toHaveBeenLastCalledWith("Article"));
        expect(onTargetTitle).not.toHaveBeenCalledWith(null);
    });

    it("keeps a stored model the list does not have", async () => {
        const { onChange, onTargetTitle } = setup({ data: { modelId: "removed" } });

        await waitFor(() => expect(onTargetTitle).toHaveBeenLastCalledWith(null));
        expect(screen.getAllByText("removed (not available)").length).toBeGreaterThan(0);
        expect(onChange).not.toHaveBeenCalled();
    });

    it("shows the model error", async () => {
        setup({ errors: { modelId: "Pick a model." } });

        expect(await screen.findByText("Pick a model.")).toBeTruthy();
    });

    it("shows a failed describe's text", async () => {
        const { onTargetTitle } = setup({
            data: { modelId: "article" },
            describe: Result.fail(new DomainError({ message: "No access." }))
        });

        expect(await screen.findByText("No access.")).toBeTruthy();
        // A failed read reports no name at all (it is not "no such model").
        expect(onTargetTitle).not.toHaveBeenCalled();
    });

    it("disables the model select when read-only", async () => {
        const { onTargetTitle } = setup({ data: { modelId: "article" }, readOnly: true });
        await waitFor(() => expect(onTargetTitle).toHaveBeenLastCalledWith("Article"));

        expect(modelSelect().disabled).toBe(true);
    });
});
