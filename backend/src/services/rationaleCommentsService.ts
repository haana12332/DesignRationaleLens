import {
  selectCommentsByLayerNodeId,
  insertComment,
  deleteCommentById,
  RationaleCommentResponse,
} from '../models/rationaleComment';

export async function getCommentsByLayerNodeId(
  layerNodeId: string,
): Promise<RationaleCommentResponse[]> {
  const rows = await selectCommentsByLayerNodeId(layerNodeId);
  return rows.map((r) => ({
    id: r.id,
    content: r.content,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
}

export async function createComment(
  layerNodeId: string,
  content: string,
): Promise<RationaleCommentResponse> {
  const row = await insertComment(layerNodeId, content);
  return {
    id: row.id,
    content: row.content,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function deleteComment(id: string): Promise<void> {
  await deleteCommentById(id);
}
