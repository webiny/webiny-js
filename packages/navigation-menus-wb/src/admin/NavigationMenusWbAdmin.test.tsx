// @vitest-environment jsdom
import React from "react";
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { render } from "@testing-library/react";
import { waitFor } from "@testing-library/react";
import { Container } from "@webiny/di";
import { CompositionProvider } from "@webiny/app";
import { DiContainerProvider } from "@webiny/app";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { NavigationMenusWithConfig } from "@webiny/navigation-menus/admin/config/NavigationMenusConfig.js";
import { useNavigationMenusConfig } from "@webiny/navigation-menus/admin/config/useNavigationMenusConfig.js";
import type { NavigationMenusConfigData } from "@webiny/navigation-menus/admin/config/types.js";
import type { NavigationMenuNode } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";
import { NavigationMenusWbAdmin } from "./NavigationMenusWbAdmin.js";
import { WbPageFormPresenterFeature } from "./presentation/WbPageForm/feature.js";
import { WbPageListFormPresenterFeature } from "./presentation/WbPageListForm/feature.js";
import { DescribeNodeTypeUseCase } from "@webiny/navigation-menus/admin/features/DescribeNodeType/abstractions/index.js";
import { ListFolderOptionsUseCase } from "@webiny/navigation-menus/admin/features/ListFolderOptions/abstractions/index.js";

interface ProbeProps {
    onConfig: (config: NavigationMenusConfigData) => void;
}

const Probe = ({ onConfig }: ProbeProps) => {
    onConfig(useNavigationMenusConfig());
    return null;
};

const renderAdmin = (container: Container, onConfig: ProbeProps["onConfig"]) => {
    render(
        <DiContainerProvider container={container}>
            <CompositionProvider>
                <NavigationMenusWbAdmin />
                <NavigationMenusWithConfig>
                    <Probe onConfig={onConfig} />
                </NavigationMenusWithConfig>
            </CompositionProvider>
        </DiContainerProvider>
    );
};

const readConfig = async (): Promise<NavigationMenusConfigData> => {
    let result: NavigationMenusConfigData | undefined;
    renderAdmin(new Container(), config => (result = config));
    await waitFor(() => expect(result?.nodeTypes.length).toBeGreaterThan(0));
    return result!;
};

const createNode = (patch: Partial<NavigationMenuNode>): NavigationMenuNode => ({
    id: "n1",
    type: "wbPage",
    data: {},
    extensions: {},
    children: [],
    ...patch
});

describe("NavigationMenusWbAdmin", () => {
    it("registers the page form's presenter and its features", async () => {
        const container = new Container();
        container.registerInstance(MainGraphQLClient, {
            execute: async () => ({})
        } as unknown as MainGraphQLClient.Interface);
        let config: NavigationMenusConfigData | undefined;
        renderAdmin(container, value => (config = value));
        await waitFor(() => expect(config?.nodeTypes.length).toBeGreaterThan(0));

        const first = WbPageFormPresenterFeature.resolve(container).presenter;
        const second = WbPageFormPresenterFeature.resolve(container).presenter;

        expect(first.vm.pickedState).toBe("none");
        expect(first).not.toBe(second);
    });

    it("registers the page list form's presenter", async () => {
        const container = new Container();
        // Editor-scoped in the app; instances stand in for them here.
        container.registerInstance(DescribeNodeTypeUseCase, {
            execute: async () => undefined
        } as unknown as DescribeNodeTypeUseCase.Interface);
        container.registerInstance(ListFolderOptionsUseCase, {
            execute: async () => undefined
        } as unknown as ListFolderOptionsUseCase.Interface);
        let config: NavigationMenusConfigData | undefined;
        renderAdmin(container, value => (config = value));
        await waitFor(() => expect(config?.nodeTypes.length).toBeGreaterThan(0));

        const first = WbPageListFormPresenterFeature.resolve(container).presenter;
        const second = WbPageListFormPresenterFeature.resolve(container).presenter;

        expect(first.vm.loading).toBe(false);
        expect(first).not.toBe(second);
    });

    it("registers wbPage and wbPageList", async () => {
        const config = await readConfig();
        expect(config.nodeTypes.map(n => n.type)).toEqual(["wbPage", "wbPageList"]);
        const [page, list] = config.nodeTypes;
        expect(page.titleFallbackTag).toBe("Uses page title");
        expect(page.linkless).toBe(false);
        expect(list.placementLabel).toBe("Show pages");
        expect(list.itemNoun).toBe("pages");
        expect(list.defaultData?.()).toEqual({ sort: ["publishedOn_DESC"], limit: 10 });
    });

    it("names the fields a type change clears", async () => {
        const [page, list] = (await readConfig()).nodeTypes;
        expect(page.fieldLabels).toEqual(["Page"]);
        expect(list.fieldLabels).toEqual(["Folder", "Conditions", "Order", "Limit"]);
    });

    it("gives only the page type a pick text", async () => {
        const config = await readConfig();
        const [page, list] = config.nodeTypes;
        expect(page.pickText).toBe("Pick a page");
        expect(list.pickText).toBeUndefined();
    });

    it("never requires a page title, requires a list title only as children", async () => {
        const [page, list] = (await readConfig()).nodeTypes;
        expect(page.titleRequired?.(createNode({}))).toBe(false);
        expect(list.titleRequired?.(createNode({ type: "wbPageList" }))).toBe(true);
        expect(
            list.titleRequired?.(createNode({ type: "wbPageList", expandPlacement: "children" }))
        ).toBe(true);
        expect(
            list.titleRequired?.(createNode({ type: "wbPageList", expandPlacement: "inline" }))
        ).toBe(false);
    });

    it("describes the title", async () => {
        const [page, list] = (await readConfig()).nodeTypes;
        expect(page.titleDescription?.(createNode({}))).toBe(
            "Empty, so it shows the page's title. Type to use a different one in this menu."
        );
        expect(page.titleDescription?.(createNode({ title: "About" }))).toBeUndefined();
        expect(list.titleDescription?.(createNode({ type: "wbPageList" }))).toBe(
            "Shown only when pages appear as children."
        );
        expect(
            list.titleDescription?.(createNode({ type: "wbPageList", expandPlacement: "inline" }))
        ).toBeUndefined();
    });
});
