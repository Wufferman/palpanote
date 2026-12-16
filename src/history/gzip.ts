/** Gzip helpers on top of the platform's CompressionStream (browsers and Node 22+). */

export class SizeLimitError extends Error {
  constructor(public readonly limit: number) {
    super(`Decompressed data exceeds ${limit} bytes`);
  }
}

async function collect(stream: ReadableStream<Uint8Array>, limit: number): Promise<Uint8Array> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel();
      throw new SizeLimitError(limit);
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

function toStream(bytes: Uint8Array): ReadableStream<BufferSource> {
  return new ReadableStream<BufferSource>({
    start(controller) {
      controller.enqueue(bytes as Uint8Array<ArrayBuffer>);
      controller.close();
    },
  });
}

export function gzip(bytes: Uint8Array): Promise<Uint8Array> {
  return collect(toStream(bytes).pipeThrough(new CompressionStream('gzip')), Number.MAX_SAFE_INTEGER);
}

/** Decompresses gzip data, aborting as soon as the output passes `limit` bytes. */
export function gunzip(bytes: Uint8Array, limit: number): Promise<Uint8Array> {
  return collect(toStream(bytes).pipeThrough(new DecompressionStream('gzip')), limit);
}
