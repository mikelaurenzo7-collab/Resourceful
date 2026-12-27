import { photoUploadSchema } from '@/lib/validations/report';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiLogger } from '@/lib/logger';
import type { Photo, PhotoInsert } from '@/types/database';

const MAX_FILE_SIZE = 50 * 1024 * 1024;
const MAX_PHOTOS_PER_REPORT = 30;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];

export function validateImageMagicBytes(buffer: Buffer, declaredType: string): boolean {
  if (buffer.length < 12) return false;

  const signatures: Record<string, (b: Buffer) => boolean> = {
    'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
    'image/png': (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
    'image/webp': (b) => b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP',
    'image/heic': (b) => {
      const ftyp = b.slice(4, 8).toString();
      return ftyp === 'ftyp' && ['heic', 'heix', 'mif1'].some((t) => b.slice(8, 12).toString().startsWith(t));
    },
    'image/heif': (b) => {
      const ftyp = b.slice(4, 8).toString();
      return ftyp === 'ftyp' && ['heic', 'heix', 'mif1'].some((t) => b.slice(8, 12).toString().startsWith(t));
    },
  };

  const check = signatures[declaredType];
  return check ? check(buffer) : false;
}

export interface PhotoUploadFailure {
  ok: false;
  status: number;
  error: string;
  details?: unknown;
}

export interface PhotoUploadSuccess {
  ok: true;
  photo: Photo;
}

export type PhotoUploadResult = PhotoUploadSuccess | PhotoUploadFailure;

export async function uploadReportPhoto(input: {
  reportId: string;
  file: File;
  photoType: string | null;
  sortOrder: string | null;
  caption: string | null;
}): Promise<PhotoUploadResult> {
  const admin = createAdminClient();
  const { count: existingPhotos } = await admin
    .from('photos')
    .select('*', { count: 'exact', head: true })
    .eq('report_id', input.reportId);

  if (existingPhotos != null && existingPhotos >= MAX_PHOTOS_PER_REPORT) {
    return { ok: false, status: 400, error: 'Maximum of 30 photos per report reached' };
  }

  if (input.file.size > MAX_FILE_SIZE) {
    return { ok: false, status: 413, error: 'File too large. Maximum size is 50MB.' };
  }

  if (!ALLOWED_TYPES.includes(input.file.type)) {
    return { ok: false, status: 400, error: 'Invalid file type. Accepted: JPEG, PNG, WebP, HEIC.' };
  }

  const parsed = photoUploadSchema.safeParse({
    photo_type: input.photoType,
    sort_order: input.sortOrder ? parseInt(input.sortOrder, 10) : 0,
    caption: input.caption ?? null,
  });

  if (!parsed.success) {
    return {
      ok: false,
      status: 400,
      error: 'Validation failed',
      details: parsed.error.flatten(),
    };
  }

  const fileExt = input.file.name.split('.').pop()?.toLowerCase() ?? 'jpg';
  const uploadType = parsed.data.photo_type ?? 'other';
  const uploadOrder = String(parsed.data.sort_order ?? 0).padStart(2, '0');
  const filename = `${input.reportId}/${uploadType}_${uploadOrder}_${Date.now()}.${fileExt}`;
  const fileBuffer = Buffer.from(await input.file.arrayBuffer());

  if (!validateImageMagicBytes(fileBuffer, input.file.type)) {
    return {
      ok: false,
      status: 400,
      error: 'File content does not match declared type. Upload a valid image.',
    };
  }

  const { error: uploadError } = await admin.storage.from('photos').upload(filename, fileBuffer, {
    contentType: input.file.type,
    upsert: false,
  });

  if (uploadError) {
    apiLogger.error({ err: uploadError.message }, 'Upload error');
    return { ok: false, status: 500, error: 'Failed to upload file' };
  }

  const photoData: PhotoInsert = {
    report_id: input.reportId,
    photo_type: parsed.data.photo_type,
    storage_path: filename,
    sort_order: parsed.data.sort_order,
    caption: parsed.data.caption ?? null,
    ai_analysis: null,
  };

  const { data: photo, error: insertError } = await admin
    .from('photos')
    .insert(photoData)
    .select()
    .single();

  if (insertError || !photo) {
    apiLogger.error({ err: insertError?.message }, 'Insert error');
    await admin.storage.from('photos').remove([filename]);
    return { ok: false, status: 500, error: 'Failed to create photo record' };
  }

  return { ok: true, photo: photo as Photo };
}
