import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { deflateSync } from "node:zlib";

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const CRC_TABLE = Array.from({ length: 256 }, (_, value) => {
  let crc = value;
  for (let bit = 0; bit < 8; bit += 1) {
    crc = (crc & 1) ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  }
  return crc >>> 0;
});

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuffer = Buffer.from(type, "ascii");
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])));
  return Buffer.concat([length, typeBuffer, data, checksum]);
}

export function createRgbGridBuffer() {
  const width = 6;
  const height = 2;
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 2;
  header[10] = 0;
  header[11] = 0;
  header[12] = 0;

  const colors = [
    [255, 0, 0], [255, 0, 0],
    [0, 255, 0], [0, 255, 0],
    [0, 0, 255], [0, 0, 255],
  ];
  const row = Buffer.from([0, ...colors.flat()]);
  const pixels = Buffer.concat(Array.from({ length: height }, () => row));

  return Buffer.concat([
    PNG_SIGNATURE,
    pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(pixels, { level: 9 })),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

export function createRgbGridDataUrl() {
  return `data:image/png;base64,${createRgbGridBuffer().toString("base64")}`;
}

export function writeRgbGridFixture(outputDirectory) {
  mkdirSync(outputDirectory, { recursive: true });
  const filePath = path.join(outputDirectory, "rgb-grid.png");
  const buffer = createRgbGridBuffer();
  writeFileSync(filePath, buffer);
  return {
    filePath,
    dataUrl: `data:image/png;base64,${buffer.toString("base64")}`,
  };
}
