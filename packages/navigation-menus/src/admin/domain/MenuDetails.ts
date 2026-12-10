import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { SettingsWarning } from "~/admin/domain/settings/SettingsWarning.js";

export interface MenuEditToken {
    systemStamp: string | null;
    savedOn: string;
    latestRevisionId: string;
    publishedRevisionId: string | null;
}

export interface MenuIdentity {
    id: string;
    displayName: string;
    type: string;
}

export interface MenuRevisionData {
    id: string;
    menuId: string;
    version: number;
    status: string;
    locked: boolean;
    title: string;
    language: string | null;
    tree: EditorNode[];
    settings: Record<string, unknown>;
    savedOn: string;
    savedBy: MenuIdentity | null;
}

export interface MenuGroupData {
    groupId: string;
    rootMenuId: string;
    slug: string;
    duplicating: boolean;
    slugLocked: boolean;
}

export interface MenuRecordData {
    menuId: string;
    groupId: string;
    source: string | null;
    syncMode: string | null;
}

export interface MenuDetails {
    menu: MenuRevisionData;
    group: MenuGroupData;
    record: MenuRecordData;
    publishedRevisionId: string | null;
    token: MenuEditToken;
}

export interface MenuWriteResult {
    menu: MenuRevisionData;
    token: MenuEditToken;
    warnings: SettingsWarning[];
    syncModeChanged: string | null;
}
