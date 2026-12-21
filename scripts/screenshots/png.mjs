// Small checks on the PNGs run.mjs writes.

/**
 * Width and height of a PNG, read from its IHDR chunk.
 *
 * @param {Uint8Array} buffer
 * @returns {{ width: number, height: number }}
 */
export function pngSize(buffer) {
    const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    if (buffer.length < 24 || signature.some((byte, i) => buffer[i] !== byte)) {
        throw new Error('not a PNG');
    }
    const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
    return { width: view.getUint32(16), height: view.getUint32(20) };
}

/**
 * Whether a full-page shot holds the whole page. When the layout scrolled an inner element
 * by `overflow` CSS pixels before the run grew the viewport, the image has to be taller than
 * the base viewport by at least that much; otherwise the bottom of the page was cut off.
 *
 * @param {{ baseHeight: number, overflow: number, scale: number, imageHeight: number }} shot
 * @returns {string | null} what is wrong, or null
 */
export function wholePageProblem({ baseHeight, overflow, scale, imageHeight }) {
    if (overflow <= 0) return null;
    const expected = Math.ceil((baseHeight + overflow) * scale);
    return imageHeight >= expected
        ? null
        : `the page scrolls ${overflow}px inside the layout, but the image is ${imageHeight}px tall (expected at least ${expected}px)`;
}
