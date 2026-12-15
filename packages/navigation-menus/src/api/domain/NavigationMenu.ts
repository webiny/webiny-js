import type { NavigationMenuNode } from "~/api/contracts/index.js";

export interface NavigationMenuIdentity {
    id: string;
    displayName: string | null;
    type: string;
}

export type NavigationMenuStatus = "draft" | "published" | "unpublished";

export interface NavigationMenu {
    id: string;
    menuId: string;
    version: number;
    status: NavigationMenuStatus;
    locked: boolean;
    title: string;
    language?: string;
    tree: NavigationMenuNode[];
    settings: Record<string, unknown>;
    systemStamp: string | null;
    savedOn: string;
    createdOn: string;
    savedBy: NavigationMenuIdentity;
    createdBy: NavigationMenuIdentity;
}

export interface NavigationMenuValues {
    title: string;
    language?: string | null;
    tree?: string | null;
    settings?: string | null;
    systemStamp?: string | null;
}

export interface NavigationMenuStorageInput {
    title?: string;
    language?: string | null;
    tree?: NavigationMenuNode[];
    settings?: Record<string, unknown> | null;
    systemStamp?: string | null;
}

export interface NavigationMenuCreateStorageInput extends NavigationMenuStorageInput {
    title: string;
}
