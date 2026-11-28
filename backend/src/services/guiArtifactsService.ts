import {
  insertGuiArtifact,
  insertLayerNodes,
  deleteGuiArtifactById,
  updateArtifactCanvas,
  selectGuiArtifactsByProjectId,
  CreateGuiArtifactRequest,
  GuiArtifactResponse,
  GuiArtifactWithNodesResponse,
  UpdateCanvasPositionResponse,
} from '../models/guiArtifact';

export async function createGuiArtifact(
  input: CreateGuiArtifactRequest,
): Promise<GuiArtifactResponse> {
  const artifact = await insertGuiArtifact(input);

  if (input.layerNodes && input.layerNodes.length > 0) {
    await insertLayerNodes(artifact.id, input.layerNodes);
  }

  return {
    id: artifact.id,
    name: artifact.name,
    canvasX: artifact.canvas_x,
    canvasY: artifact.canvas_y,
    createdAt: artifact.created_at,
  };
}

export async function getGuiArtifactsByProjectId(
  projectId: string,
): Promise<GuiArtifactWithNodesResponse[]> {
  return selectGuiArtifactsByProjectId(projectId);
}

export async function removeGuiArtifact(id: string): Promise<void> {
  await deleteGuiArtifactById(id);
}

export async function updateGuiArtifactPosition(
  id: string,
  canvasX: number,
  canvasY: number,
): Promise<UpdateCanvasPositionResponse> {
  await updateArtifactCanvas(id, canvasX, canvasY);
  return { id, canvasX, canvasY };
}
