export interface CodeChangedVm {
    title: string;
    lines: string[];
    note: string | null;
    actionText: string;
    pending: boolean;
}
