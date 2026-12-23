import { createAbstraction } from "@webiny/feature/api";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationSettings } from "~/api/domain/NavigationSettings.js";
import type { SharedReads } from "~/api/domain/SharedReads.js";
import type { NavigationNodeIssues } from "~/api/domain/resolvedMenu.js";
import type { ResolvedNavigationNode } from "~/api/domain/resolvedMenu.js";
import type { NavigationTargetTitles } from "~/api/domain/resolvedMenu.js";

export interface MenuBuilderInput {
    menu: NavigationMenu;
    settings: NavigationSettings;
    reads: SharedReads;
}

export interface MenuBuilderOutput {
    nodes: ResolvedNavigationNode[];
    nodeIssues: NavigationNodeIssues;
    /** Union of every generated node's watch ids. */
    generatedWatchIds: string[];
    targetTitles: NavigationTargetTitles;
}

export interface IMenuBuilder {
    /** Rejects only when a node type throws. */
    execute(input: MenuBuilderInput): Promise<MenuBuilderOutput>;
}

export const MenuBuilder = createAbstraction<IMenuBuilder>("NavigationMenus/MenuBuilder");

export namespace MenuBuilder {
    export type Interface = IMenuBuilder;
    export type Input = MenuBuilderInput;
    export type Output = MenuBuilderOutput;
}
