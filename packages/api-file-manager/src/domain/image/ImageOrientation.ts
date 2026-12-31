export class ImageOrientation {
    private static readonly UPRIGHT = 1;
    private static readonly UNKNOWN = "unknown";

    private constructor(private readonly value: number | undefined) {}

    static from(value: number | null | undefined): ImageOrientation {
        return new ImageOrientation(value ?? undefined);
    }

    isKnownUpright(): boolean {
        return this.value === ImageOrientation.UPRIGHT;
    }

    toString(): string {
        return this.value === undefined ? ImageOrientation.UNKNOWN : String(this.value);
    }
}
