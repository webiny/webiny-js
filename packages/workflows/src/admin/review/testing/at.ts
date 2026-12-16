export const at = (hour: number, minute: number): string => {
    return new Date(2026, 9, 16, hour, minute).toISOString();
};
