import type { NavigationNodeType } from "@webiny/api-core/features/navigationMenus/index.js";

export type NodeTypeLookup = (type: string) => NavigationNodeType.Interface | undefined;
