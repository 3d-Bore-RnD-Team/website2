import sharp from "sharp";

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_WIDTH = 1600;
const WEBP_QUALITY = 82;

export const imageKind = (bytes: Uint8Array): "jpeg" | "png" | "webp" | null => {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpeg";
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47)
    return "png";
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "webp";
  }
  return null;
};

export const preparePortfolioImage = async (
  bytes: Uint8Array,
): Promise<{ readonly body: Buffer } | { readonly error: "size" | "type" }> => {
  if (bytes.byteLength > MAX_IMAGE_BYTES) return { error: "size" };
  if (imageKind(bytes) === null) return { error: "type" };
  try {
    const body = await sharp(bytes)
      .rotate()
      .resize({ width: MAX_WIDTH, withoutEnlargement: true })
      .webp({ quality: WEBP_QUALITY })
      .toBuffer();
    return { body };
  } catch {
    return { error: "type" };
  }
};
