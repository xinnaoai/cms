const FULL_WIDTH = 2000;
const SMALL_WIDTH = 800;
/** iPhone 的画布上限约 1670 万像素，超过会得到空白图 */
const MAX_PIXELS = 16_000_000;

/** 动图压缩后会只剩一帧，所以原样上传。 */
async function isAnimated(file: File) {
  const bytes = new Uint8Array(await file.slice(0, 65536).arrayBuffer());
  const text = new TextDecoder('latin1').decode(bytes);
  if (text.startsWith('GIF8')) return true;
  if (text.startsWith('RIFF') && text.slice(12, 16) === 'VP8X') return (bytes[20] & 2) !== 0;
  if (text.slice(1, 4) === 'PNG') return text.includes('acTL');
  return text.slice(4, 12) === 'ftypavis';
}

const toBlob = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

function hasTransparency(canvas: HTMLCanvasElement) {
  const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 3; i < data.length; i += 4) if (data[i] < 255) return true;
  return false;
}

async function render(image: ImageBitmap, maxWidth: number, quality: number) {
  const scale = Math.min(1, maxWidth / image.width, Math.sqrt(MAX_PIXELS / (image.width * image.height)));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext('2d')!;
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  let blob = await toBlob(canvas, 'image/webp', quality);
  // Safari 不能生成 WebP，会给出很大的 PNG；不透明的图片改用 JPG
  if (blob?.type !== 'image/webp' && !hasTransparency(canvas)) blob = await toBlob(canvas, 'image/jpeg', quality);
  return { blob, resized: scale < 1 };
}

/**
 * 上传前在浏览器里压缩：大图最宽 2000 像素，小图最宽 800 像素，用在列表和手机上。
 * 重新生成的图片不含拍摄地点等信息。动图和浏览器打不开的文件原样返回，由服务器检查。
 */
export async function compressImage(file: File): Promise<{ full: Blob; small?: Blob }> {
  if (await isAnimated(file)) return { full: file };
  const image = await createImageBitmap(file).catch(() => null);
  if (!image) return { full: file };
  try {
    const full = await render(image, FULL_WIDTH, 0.82);
    const small = await render(image, SMALL_WIDTH, 0.8);
    // 本来就很小的图，压缩后反而变大时保留原图
    const best = full.blob && (full.resized || full.blob.size < file.size) ? full.blob : file;
    return { full: best, small: small.blob && small.blob.size < best.size ? small.blob : undefined };
  } finally {
    image.close();
  }
}
