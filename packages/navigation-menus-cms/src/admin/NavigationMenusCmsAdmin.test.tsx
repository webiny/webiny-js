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
import { NavigationMenusWithConfig } from "@webiny/navigation-menus/admin/config/NavigationMenusConfig.js";
import { useNavigationMenusConfig } from "@webiny/navigation-menus/admin/config/useNavigationMenusConfig.js";
import type { NavigationMenusConfigData } from "@webiny/navigation-menus/admin/config/types.js";
import type { NavigationMenuNode } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";
import { DescribeNodeTypeUseCase } from "@webiny/navigation-menus/admin/features/DescribeNodeType/abstractions/index.js";
import { NavigationMenusCmsAdmin } from "./NavigationMenusCmsAdmin.js";
import { CmsGraphQLClient } from "@webiny/app-headless-cms/features/graphQLClient/index.js";
import { ModelOptionsPresenterFeature } from "./presentation/ModelOptions/feature.js";
import { CmsEntryFormPresenterFeature } from "./presentation/CmsEntryForm/feature.js";
import { CmsEntryListFormPresenterFeature } from "./presentation/CmsEntryListForm/feature.js";
import { SettingKeySegments } from "@webiny/navigation-menus/admin/features/SettingKeySegments/abstractions.js";
import { ListFolderOptionsUseCase } from "@webiny/navigation-menus/admin/features/ListFolderOptions/abstractions/index.js";
import { CmsEntryListLeadForm } from "./nodeTypes/CmsEntryListLeadForm.js";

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
                <NavigationMenusCmsAdmin />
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
    type: "cmsEntry",
    data: {},
    extensions: {},
    children: [],
    ...patch
});

describe("NavigationMenusCmsAdmin", () => {
    it("registers the model options presenter", async () => {
        const container = new Container();
        // Editor-scoped in the app; an instance stands in for it here.
        container.registerInstance(DescribeNodeTypeUseCase, {
            execute: async () => undefined
        } as unknown as DescribeNodeTypeUseCase.Interface);
        let config: NavigationMenusConfigData | undefined;
        renderAdmin(container, value => (config = value));
        await waitFor(() => expect(config?.nodeTypes.length).toBeGreaterThan(0));

        const first = ModelOptionsPresenterFeature.resolve(container).presenter;
        const second = ModelOptionsPresenterFeature.resolve(container).presenter;

        expect(first.vm.loading).toBe(false);
        expect(first).not.toBe(second);
    });

    it("registers the entry form's presenter and its features", async () => {
        const container = new Container();
        container.registerInstance(CmsGraphQLClient, {
            execute: async () => ({})
        } as unknown as CmsGraphQLClient.Interface);
        let config: NavigationMenusConfigData | undefined;
        renderAdmin(container, value => (config = value));
        await waitFor(() => expect(config?.nodeTypes.length).toBeGreaterThan(0));

        const first = CmsEntryFormPresenterFeature.resolve(container).presenter;
        const second = CmsEntryFormPresenterFeature.resolve(container).presenter;

        expect(first.vm.pickedState).toBe("none");
        expect(first).not.toBe(second);
    });

    it("registers the entry list form's presenter", async () => {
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

        const first = CmsEntryListFormPresenterFeature.resolve(container).presenter;
        const second = CmsEntryListFormPresenterFeature.resolve(container).presenter;

        expect(first.vm.loading).toBe(false);
        expect(first).not.toBe(second);
    });

    it("registers the URL template settings fields and the model segments", async () => {
        const container = new Container();
        container.registerInstance(DescribeNodeTypeUseCase, {
            execute: async () => undefined
        } as unknown as DescribeNodeTypeUseCase.Interface);
        let config: NavigationMenusConfigData | undefined;
        renderAdmin(container, value => (config = value));
        await waitFor(() => expect(config?.settingsFields.length).toBe(4));

        const providers = container.resolveAll(SettingKeySegments);
        expect(providers.map(p => p.prefix)).toEqual(["cms.models"]);
    });

    it("registers cmsEntry, cmsModel and cmsEntryList", async () => {
        const config = await readConfig();
        expect(config.nodeTypes.map(n => n.type)).toEqual(["cmsEntry", "cmsModel", "cmsEntryList"]);
        const [entry, model, list] = config.nodeTypes;
        expect(entry.description).toBe("Pick a model, then one entry.");
        expect(entry.titleFallbackTag).toBe("Uses entry title");
        expect(entry.linkless).toBe(false);
        expect(entry.placementLabel).toBeUndefined();
        expect(model.description).toBe("Links to the model's landing page.");
        expect(model.titleFallbackTag).toBe("Uses model name");
        expect(model.linkless).toBe(false);
        expect(model.placementLabel).toBeUndefined();
        expect(list.description).toBe("Entries of a model by query: conditions, order and limit.");
        expect(list.placementLabel).toBe("Show entries");
        expect(list.itemNoun).toBe("entries");
        expect(list.titleFallbackTag).toBeUndefined();
        expect(list.linkless).toBe(false);
        expect(list.defaultData?.()).toEqual({ sort: ["firstPublishedOn_DESC"], limit: 10 });
        expect(list.leadForm).toBe(CmsEntryListLeadForm);
        expect(entry.leadForm).toBeUndefined();
        expect(model.leadForm).toBeUndefined();
    });

    it("names the fields a type change clears", async () => {
        const [entry, model, list] = (await readConfig()).nodeTypes;
        expect(entry.fieldLabels).toEqual(["Model", "Entry"]);
        expect(model.fieldLabels).toEqual(["Model"]);
        expect(list.fieldLabels).toEqual(["Model", "Filter", "Sort by", "Order", "Limit"]);
    });

    it("gives only the entry type a pick text", async () => {
        const config = await readConfig();
        const [entry, model, list] = config.nodeTypes;
        expect(entry.pickText).toBe("Pick an entry");
        expect(model.pickText).toBeUndefined();
        expect(list.pickText).toBeUndefined();
    });

    it("never requires an entry or model title, requires a list title only as children", async () => {
        const [entry, model, list] = (await readConfig()).nodeTypes;
        expect(entry.titleRequired?.(createNode({}))).toBe(false);
        expect(model.titleRequired?.(createNode({ type: "cmsModel" }))).toBe(false);
        expect(list.titleRequired?.(createNode({ type: "cmsEntryList" }))).toBe(true);
        expect(
            list.titleRequired?.(createNode({ type: "cmsEntryList", expandPlacement: "children" }))
        ).toBe(true);
        expect(
            list.titleRequired?.(createNode({ type: "cmsEntryList", expandPlacement: "inline" }))
        ).toBe(false);
    });

    it("describes the title", async () => {
        const [entry, model, list] = (await readConfig()).nodeTypes;
        expect(entry.titleDescription?.(createNode({}))).toBe(
            "Empty, so it shows the entry's title. Type to use a different one in this menu."
        );
        expect(entry.titleDescription?.(createNode({ title: "News" }))).toBeUndefined();
        expect(model.titleDescription?.(createNode({ type: "cmsModel" }))).toBe(
            "Empty, so it shows the model's name. Type to use a different one in this menu."
        );
        expect(
            model.titleDescription?.(createNode({ type: "cmsModel", title: "Articles" }))
        ).toBeUndefined();
        expect(list.titleDescription?.(createNode({ type: "cmsEntryList" }))).toBe(
            "Shown only when entries appear as children."
        );
        expect(
            list.titleDescription?.(createNode({ type: "cmsEntryList", expandPlacement: "inline" }))
        ).toBeUndefined();
    });
});
