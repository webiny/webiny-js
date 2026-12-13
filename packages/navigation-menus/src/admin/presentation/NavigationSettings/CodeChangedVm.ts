/** The "Code changed" banner of the settings screen. */
export interface CodeChangedVm {
    title: string;
    lines: string[];
    /** A line under the lines, as small text; null for none. */
    note: string | null;
    /** The action's label; the pending label while the rebuild request runs. */
    actionText: string;
    /** The rebuild request runs: the action is disabled. */
    pending: boolean;
}
