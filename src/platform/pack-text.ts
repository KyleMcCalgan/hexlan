async function through(
  data: Uint8Array<ArrayBuffer>,
  by: ReadableWritablePair<Uint8Array, BufferSource>,
): Promise<ArrayBuffer> {
  return new Response(new Blob([data]).stream().pipeThrough(by)).arrayBuffer();
}

/**
 * Makes long texts small with the browser's own compression (a replay to about a twelfth, D-096). Both answer null
 * where the browser cannot, or when the bytes are not what was packed.
 */
export const textPacker = {
  async pack(text: string): Promise<Uint8Array | null> {
    try {
      const bytes = new TextEncoder().encode(text);
      return new Uint8Array(await through(bytes, new CompressionStream('deflate-raw')));
    } catch {
      return null;
    }
  },
  async unpack(bytes: Uint8Array): Promise<string | null> {
    try {
      const packed = new Uint8Array(bytes);
      return new TextDecoder().decode(
        await through(packed, new DecompressionStream('deflate-raw')),
      );
    } catch {
      return null;
    }
  },
};
