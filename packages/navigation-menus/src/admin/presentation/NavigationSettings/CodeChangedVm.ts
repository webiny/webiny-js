/** The "Code changed" banner of the settings screen. */
export interface CodeChangedVm {
    title: string;
    lines: string[];
    /** A line under the lines, as small text; null for none. */
    note: string | null;
    actionText: string;
}
