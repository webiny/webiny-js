export interface StepColour {
    label: string;
    value: string;
}

export class StepColourRules {
    /*
     * The ten step colour presets (R273, UI-2), stored as the prototype's CSS variable strings so they
     * follow the theme (the review UI renders `step.color` as a CSS background, 8a). The labels are the
     * prototype's (`Workflow Editor.dc.html:505`).
     */
    public static readonly PALETTE: StepColour[] = [
        { label: "Orange", value: "var(--color-primary-500)" },
        { label: "Rust", value: "var(--color-primary-800)" },
        { label: "Amber", value: "var(--color-warning-600)" },
        { label: "Olive", value: "var(--color-warning-800)" },
        { label: "Teal", value: "var(--color-success-500)" },
        { label: "Green", value: "var(--color-success-800)" },
        { label: "Red", value: "var(--color-destructive-500)" },
        { label: "Maroon", value: "var(--color-destructive-700)" },
        { label: "Gray", value: "var(--color-neutral-500)" },
        { label: "Ink", value: "var(--color-neutral-900)" }
    ];

    // A new step takes Orange.
    public static readonly DEFAULT = "var(--color-primary-500)";

    // What a step with an empty stored colour is drawn with (the server stores "" by default).
    public static readonly FALLBACK = "var(--color-neutral-500)";

    public static readonly HEX_MESSAGE = "Enter a hex colour, e.g. #3B6FD4.";

    private static readonly HEX_COLOUR = /^#[0-9A-Fa-f]{6}$/;

    // A custom colour is `#RRGGBB` (R273).
    public static isHex(value: string): boolean {
        return StepColourRules.HEX_COLOUR.test(value);
    }

    /*
     * A colour value is wrong only when it is a hex attempt (starts with `#`) that is not `#RRGGBB`
     * (R273). A preset token string and a loaded value that is neither stay valid and are kept.
     */
    public static isValid(colour: string): boolean {
        if (!colour.startsWith("#")) {
            return true;
        }
        return StepColourRules.isHex(colour);
    }
}
