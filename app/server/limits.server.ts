const MB = 1024 * 1024;

// Defense-in-depth check before Sharp processes an uploaded image.
export const MAX_IMAGE_RAW_BYTES = 15 * MB;

// Max edge length (px) after resize. Aspect ratio is preserved.
export const MAX_IMAGE_DIMENSION = 2000;

// WebP quality used by the image pipeline.
export const IMAGE_OUTPUT_QUALITY = 80;
