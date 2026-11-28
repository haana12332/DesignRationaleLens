import {
  selectAttributesByProjectId,
  selectLayerNodeIdsByArtifactId,
  insertAttributesIgnoringDuplicates,
  AttributeDraft,
  AttributeResponse,
} from '../models/attribute';

export async function getProjectAttributes(projectId: string): Promise<AttributeResponse[]> {
  return selectAttributesByProjectId(projectId);
}

/** 成果物の外のノードを指す属性があれば、その id を返す（なければ空） */
export async function findForeignNodeIds(artifactId: string, drafts: AttributeDraft[]): Promise<string[]> {
  const own = await selectLayerNodeIdsByArtifactId(artifactId);
  return [...new Set(drafts.map((d) => d.layerNodeId).filter((id) => !own.has(id)))];
}

export async function saveFigmaAttributes(drafts: AttributeDraft[]): Promise<void> {
  await insertAttributesIgnoringDuplicates(drafts);
}
