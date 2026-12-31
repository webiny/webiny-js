interface StoredImageSize {
    width?: number | null;
    height?: number | null;
    orientation?: number | null;
}

export class ShownImageSize {
    // EXIF orientations from 5 to 8 turn the stored pixels by a quarter.
    private static readonly FIRST_QUARTER_TURN = 5;

    private constructor(
        public readonly width: number | undefined,
        public readonly height: number | undefined
    ) {}

    static fromMetadata(image: StoredImageSize | null | undefined): ShownImageSize {
        const width = image?.width ?? undefined;
        const height = image?.height ?? undefined;
        const orientation = image?.orientation ?? 1;

        if (orientation >= ShownImageSize.FIRST_QUARTER_TURN) {
            return new ShownImageSize(height, width);
        }
        return new ShownImageSize(width, height);
    }
}
