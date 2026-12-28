import { compressImage } from './compress';

/** 压缩并上传一张图片；上传期间在所属表单上计数，防止提前保存。 */
export async function uploadImage(file: File, form: HTMLFormElement | null) {
  const count = (delta: number) => {
    if (form) form.dataset.uploading = String(Number(form.dataset.uploading ?? 0) + delta);
  };
  count(1);
  try {
    if (file.size > 50 * 1024 * 1024) throw new Error('图片不能超过 50 MB');
    const { full, small } = await compressImage(file);
    if (full.size > 10 * 1024 * 1024) throw new Error('图片压缩后仍超过 10 MB，请换一张小一些的');
    const body = new FormData();
    body.append('file', full, file.name);
    if (small) body.append('small', small, file.name);
    const response = await fetch('/admin/api/upload', { method: 'POST', body });
    const result = (await response.json().catch(() => ({}))) as { key?: string; url?: string; error?: string };
    if (!response.ok || !result.key || !result.url) throw new Error(result.error ?? '上传失败，请重试');
    return { key: result.key, url: result.url };
  } finally {
    count(-1);
  }
}

export const errorText = (file: File, error: unknown) =>
  `${file.name}：${error instanceof Error ? error.message : '上传失败，请重试'}`;
