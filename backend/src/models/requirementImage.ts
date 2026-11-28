import { supabase } from '../config/supabase';

// ----------------------------------------------------------------
// 型定義
// ----------------------------------------------------------------
export const REQUIREMENT_IMAGE_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] as const;
export type RequirementImageMimeType = (typeof REQUIREMENT_IMAGE_MIME_TYPES)[number];

/** 一覧・作成の応答（画像本体は含めない） */
export interface RequirementImageResponse {
  id: string;
  projectId: string;
  fileName: string;
  mimeType: RequirementImageMimeType;
  byteSize: number;
  width: number | null;
  height: number | null;
  /** Markdown に書く URL */
  url: string;
  createdAt: string;
}

export interface InsertRequirementImageInput {
  projectId: string;
  fileName: string;
  mimeType: RequirementImageMimeType;
  /** Base64 */
  data: string;
  byteSize: number;
  width: number | null;
  height: number | null;
}

const COLUMNS = 'id, project_id, file_name, mime_type, byte_size, width, height, created_at';

export const requirementImageUrl = (id: string) => `/api/requirement-images/${id}`;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toResponse(row: any): RequirementImageResponse {
  return {
    id: row.id,
    projectId: row.project_id,
    fileName: row.file_name,
    mimeType: row.mime_type,
    byteSize: row.byte_size,
    width: row.width,
    height: row.height,
    url: requirementImageUrl(row.id),
    createdAt: row.created_at,
  };
}

// ----------------------------------------------------------------
// クエリ
// ----------------------------------------------------------------
export async function insertRequirementImage(input: InsertRequirementImageInput): Promise<RequirementImageResponse> {
  const { data, error } = await supabase
    .from('requirement_images')
    .insert({
      project_id: input.projectId,
      file_name: input.fileName,
      mime_type: input.mimeType,
      data: input.data,
      byte_size: input.byteSize,
      width: input.width,
      height: input.height,
    })
    .select(COLUMNS)
    .single();
  if (error || !data) throw new Error(error?.message ?? '画像の保存に失敗しました');
  return toResponse(data);
}

/** 画像本体（Base64）と種類。なければ null */
export async function selectRequirementImageData(
  id: string,
): Promise<{ mimeType: RequirementImageMimeType; data: string } | null> {
  const { data, error } = await supabase
    .from('requirement_images')
    .select('mime_type, data')
    .eq('id', id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? { mimeType: data.mime_type, data: data.data } : null;
}
