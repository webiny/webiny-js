export interface SettingPlaceholderWarning {
    code: string;
    message: string;
}

export interface SettingPlaceholder {
    key: string;
    label: string;
    kind: string;
    uniquePerEntry: boolean;
    warning: SettingPlaceholderWarning | null;
}
