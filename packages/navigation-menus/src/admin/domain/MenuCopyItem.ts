export interface MenuCopyItem {
    menuId: string;
    title: string;
    language: string | null;
    status: string;
    syncMode: string | null;
}

export interface MenuCopiesData {
    rootMenuId: string;
    copies: MenuCopyItem[];
}
