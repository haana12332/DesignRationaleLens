import {
  insertRequirementImage,
  selectRequirementImageData,
  REQUIREMENT_IMAGE_MIME_TYPES,
  RequirementImageMimeType,
  RequirementImageResponse,
} from '../models/requirementImage';

/** 1 枚の上限（デコード後）。フロントエンドで縮小してから送るので、通常はこれよりずっと小さい */
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export class InvalidImageError extends Error {}

const DATA_URL_PATTERN = /^data:([a-z]+\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/]+={0,2})$/;

/** ファイルの先頭のバイトで種類を確かめる（data URL の宣言だけを信用しない） */
function sniffMimeType(buf: Buffer): RequirementImageMimeType | null {
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length >= 6 && (buf.subarray(0, 6).toString('ascii') === 'GIF87a' || buf.subarray(0, 6).toString('ascii') === 'GIF89a')) return 'image/gif';
  if (buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  return null;
}

export interface UploadRequirementImageInput {
  dataUrl: string;
  fileName?: string;
  width?: number | null;
  height?: number | null;
}

export async function uploadRequirementImage(
  projectId: string,
  input: UploadRequirementImageInput,
): Promise<RequirementImageResponse> {
  const match = DATA_URL_PATTERN.exec(input.dataUrl);
  if (!match) throw new InvalidImageError('画像は data URL（Base64）で送ってください');
  const declared = match[1];
  const base64 = match[2];
  if (!(REQUIREMENT_IMAGE_MIME_TYPES as readonly string[]).includes(declared)) {
    throw new InvalidImageError('PNG・JPEG・WebP・GIF の画像だけ挿入できます');
  }
  const buf = Buffer.from(base64, 'base64');
  if (buf.length === 0) throw new InvalidImageError('画像が空です');
  if (buf.length > MAX_IMAGE_BYTES) {
    throw new InvalidImageError(`画像が大きすぎます（上限 ${MAX_IMAGE_BYTES / 1024 / 1024}MB）`);
  }
  const actual = sniffMimeType(buf);
  if (!actual) throw new InvalidImageError('画像として読み込めませんでした');

  const dim = (n: unknown) => (typeof n === 'number' && Number.isInteger(n) && n > 0 ? n : null);
  return insertRequirementImage({
    projectId,
    // パス区切りや制御文字は取り除く
    fileName: (input.fileName ?? '').replace(/[\\/\u0000-\u001f]/g, '').slice(0, 200),
    mimeType: actual,
    data: base64,
    byteSize: buf.length,
    width: dim(input.width),
    height: dim(input.height),
  });
}

export async function getRequirementImage(id: string): Promise<{ mimeType: RequirementImageMimeType; body: Buffer } | null> {
  const row = await selectRequirementImageData(id);
  return row ? { mimeType: row.mimeType, body: Buffer.from(row.data, 'base64') } : null;
}
