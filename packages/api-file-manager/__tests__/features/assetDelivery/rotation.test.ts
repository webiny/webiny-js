import { beforeAll } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import sharp from "sharp";
import type { Sharp } from "sharp";
import { cropImageBuffer } from "~/features/assetDelivery/assetTypes/image/transformImage.js";
import { extractFramedRegion } from "~/features/assetDelivery/assetTypes/image/transformImage.js";
import { transformImageBuffer } from "~/features/assetDelivery/assetTypes/image/transformImage.js";
import { Crop } from "~/domain/image/Crop.js";
import { Framing } from "~/domain/image/Framing.js";
import { SharpTransformer } from "~/features/assetDelivery/assetTypes/image/SharpTransformer.js";

const WIDTH = 40;
const HEIGHT = 80;
const ORIENTATIONS = [1, 2, 3, 4, 5, 6, 7, 8];

// How a camera stores an upright photo for each EXIF orientation: the opposite of what the tag
// tells the viewer to do. Sharp always mirrors before it rotates.
const STORE: Record<number, (image: Sharp) => Sharp> = {
    1: image => image,
    2: image => image.flop(),
    3: image => image.rotate(180),
    4: image => image.flip(),
    5: image => image.flop().rotate(270),
    6: image => image.rotate(270),
    7: image => image.flop().rotate(90),
    8: image => image.rotate(90)
};

// Every pixel has its own colour, so a wrong region or a wrong turn can't go unnoticed.
const createUpright = () => {
    const pixels = Buffer.alloc(WIDTH * HEIGHT * 3);
    for (let y = 0; y < HEIGHT; y++) {
        for (let x = 0; x < WIDTH; x++) {
            pixels.set([x * 6, y * 3, 128], (y * WIDTH + x) * 3);
        }
    }
    return sharp(pixels, { raw: { width: WIDTH, height: HEIGHT, channels: 3 } })
        .png()
        .toBuffer();
};

const createStored = async (upright: Buffer, orientation: number) => {
    const turned = await STORE[orientation](sharp(upright)).png().toBuffer();
    return sharp(turned).withMetadata({ orientation }).png().toBuffer();
};

// What a viewer shows: the pixels, turned by the tag when there is one.
const view = async (buffer: Buffer) => {
    const { data, info } = await sharp(buffer)
        .autoOrient()
        .removeAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
    return { width: info.width, height: info.height, pixels: data.toString("hex") };
};

describe.each(ORIENTATIONS)("a photo with orientation %i", orientation => {
    let upright: Buffer;
    let stored: Buffer;

    beforeAll(async () => {
        upright = await createUpright();
        stored = await createStored(upright, orientation);
    });

    const expectRegion = async (
        actual: Buffer,
        region: { left: number; top: number; width: number; height: number }
    ) => {
        const expected = await sharp(upright).extract(region).toBuffer();
        const shownActual = await view(actual);
        const shownExpected = await view(expected);
        expect(shownActual).toEqual(shownExpected);
    };

    it("is stored turned and shown upright", async () => {
        const metadata = await sharp(stored).metadata();
        expect(metadata.orientation).toBe(orientation);
        await expectRegion(stored, { left: 0, top: 0, width: WIDTH, height: HEIGHT });
    });

    it("is cropped as shown", async () => {
        const crop = { top: 0.5, left: 0.25, bottom: 0.125, right: 0 };
        const region = { left: 10, top: 40, width: 30, height: 30 };

        const framing = Framing.from({ crop });
        const framed = await extractFramedRegion(stored, framing);
        const cropped = await cropImageBuffer(stored, crop);

        await expectRegion(framed, region);
        await expectRegion(cropped, region);
    });

    it("is cut to an aspect ratio as shown", async () => {
        const framing = Framing.from({ aspectRatio: 2 });
        const framed = await extractFramedRegion(stored, framing);

        await expectRegion(framed, { left: 0, top: 30, width: 40, height: 20 });
    });

    it("keeps the focal point as shown", async () => {
        const framing = Framing.from({
            crop: { top: 0, left: 0.5, bottom: 0, right: 0 },
            aspectRatio: 1,
            focal: { x: 0.75, y: 0.75 }
        });
        const framed = await extractFramedRegion(stored, framing);

        await expectRegion(framed, { left: 20, top: 50, width: 20, height: 20 });
    });

    it("gets the requested width as shown", async () => {
        const { buffer } = await transformImageBuffer({
            buffer: stored,
            animated: false,
            sourceContentType: "image/png",
            widths: [20],
            options: { width: 20 }
        });

        const expected = await sharp(upright).resize({ width: 20 }).toBuffer();
        const shownActual = await view(buffer);
        const shownExpected = await view(expected);
        expect(shownActual).toEqual(shownExpected);
    });

    it("is optimized the right way up", async () => {
        const pipeline = await new SharpTransformer().optimizePng(stored);
        const optimized = await pipeline.toBuffer();

        await expectRegion(optimized, { left: 0, top: 0, width: WIDTH, height: HEIGHT });
    });
});

describe("a photo without a rotation tag", () => {
    const createPhoto = async () => {
        const upright = await createUpright();
        return sharp(upright).jpeg().toBuffer();
    };

    it("is cropped to the same bytes as without rotation handling", async () => {
        const photo = await createPhoto();
        const expected = await sharp(photo)
            .extract({ left: 0, top: 40, width: 40, height: 40 })
            .toBuffer();

        const framing = Framing.from({ crop: { top: 0.5, left: 0, bottom: 0, right: 0 } });
        const actual = await extractFramedRegion(photo, framing);

        expect(actual.equals(expected)).toBe(true);
    });

    it("is resized to the same bytes as without rotation handling", async () => {
        const photo = await createPhoto();
        const expected = await sharp(photo)
            .withMetadata()
            .resize({ width: 20, withoutEnlargement: true })
            .toBuffer();

        const { buffer } = await transformImageBuffer({
            buffer: photo,
            animated: false,
            sourceContentType: "image/jpeg",
            widths: [20],
            options: { width: 20 }
        });

        expect(buffer.equals(expected)).toBe(true);
    });
});

describe("an animation with a rotation tag", () => {
    it("keeps its frames and its tag", async () => {
        const upright = await createUpright();
        const secondFrame = await sharp(upright).flip().toBuffer();
        const animation = await sharp([upright, secondFrame], { join: { animated: true } })
            .withMetadata({ orientation: 6 })
            .webp()
            .toBuffer();

        const { buffer } = await transformImageBuffer({
            buffer: animation,
            animated: true,
            sourceContentType: "image/webp",
            widths: [20],
            options: { width: 20 }
        });

        const metadata = await sharp(buffer).metadata();
        expect(metadata.pages).toBe(2);
        expect(metadata.orientation).toBe(6);
    });
});

describe("Framing", () => {
    const crop = { top: 0.5, left: 0, bottom: 0, right: 0 };

    it("uses the crop of the file unless the request has its own", () => {
        const requested = { top: 0, left: 0.25, bottom: 0, right: 0 };

        const fromFile = Framing.from({}, { crop });
        const fromRequest = Framing.from({ crop: requested }, { crop });

        expect(fromFile.crop.insets).toEqual(crop);
        expect(fromRequest.crop.insets).toEqual(requested);
    });

    it("keeps the stored copies of a photo that isn't rotated", () => {
        const cropSignature = Crop.from(crop).signature();
        const whole = Framing.from({}, { orientation: 1 });
        const cropped = Framing.from({ crop }, { orientation: 1 });

        expect(whole.signature()).toBeUndefined();
        expect(cropped.signature()).toBe(cropSignature);
    });

    it.each([undefined, 2, 3, 4, 5, 6, 7, 8])(
        "leaves the old copies behind for orientation %s",
        orientation => {
            const cropSignature = Crop.from(crop).signature();
            const whole = Framing.from({}, { orientation });
            const cropped = Framing.from({ crop }, { orientation });

            expect(whole.signature()).toBeTruthy();
            expect(cropped.signature()).toBeTruthy();
            expect(cropped.signature()).not.toBe(cropSignature);
        }
    );
});
