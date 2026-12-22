/** A watch id's record holds group keys; a group's record holds watch ids. */
export interface NavigationMenuWatch {
    key: string;
    values: string[];
}

export interface NavigationMenuWatchValues {
    key: string;
    valuesJson?: string | null;
}
