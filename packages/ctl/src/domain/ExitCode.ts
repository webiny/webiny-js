/**
 * The process exit codes. They're part of the CLI's contract with agents and scripts, so a code
 * never changes meaning.
 */
export const ExitCode = {
    Ok: 0,
    Error: 1,
    Usage: 2,
    AuthRequired: 3,
    Forbidden: 4,
    NotFound: 5,
    Network: 6
} as const;

export type ExitCode = (typeof ExitCode)[keyof typeof ExitCode];
