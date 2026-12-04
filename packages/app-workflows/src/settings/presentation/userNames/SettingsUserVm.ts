// The user part of a Settings > Workflows table row view model.
export interface SettingsUserVm {
    userId: string;
    // The display name, `Deleted user` or the raw id.
    label: string;
    // A deleted user.
    muted: boolean;
    // The avatar initials of a found user; null for a deleted or not yet known user (icon avatar).
    initials: string | null;
    // `This user no longer exists` for a deleted user, else the team names, else null.
    subLine: string | null;
}
