const MB = 1024 * 1024;

/**
   Upload limits the browser checks before sending, so a too-large set of
   photos is refused in the form instead of ending on a bare 413 page.
   The server enforces the same numbers.
 */

// Hard cap on a single HTTP request body. Enforced in Express.
export const MAX_REQUEST_BYTES = 20 * MB;

// Largest individual file we'll accept from the multipart parser.
export const MAX_UPLOAD_BYTES = 15 * MB;

export const MAX_IMAGE_ALT_TEXT_LENGTH = 160;
