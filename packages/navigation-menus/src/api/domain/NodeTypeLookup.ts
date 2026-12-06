import type { NavigationNodeType } from "~/api/contracts/index.js";

export type NodeTypeLookup = (type: string) => NavigationNodeType.Interface | undefined;
