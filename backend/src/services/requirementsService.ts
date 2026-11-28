import {
  selectRequirementsByProjectId,
  insertRequirement,
  updateRequirementById,
  deleteRequirementById,
  CreateRequirementRequest,
  UpdateRequirementRequest,
  RequirementResponse,
} from '../models/requirement';

export async function getRequirements(projectId: string): Promise<RequirementResponse[]> {
  return selectRequirementsByProjectId(projectId);
}

export async function createRequirement(
  projectId: string,
  input: CreateRequirementRequest,
): Promise<RequirementResponse> {
  return insertRequirement(projectId, { ...input, title: input.title.trim() });
}

export async function updateRequirement(
  id: string,
  input: UpdateRequirementRequest,
): Promise<RequirementResponse | null> {
  return updateRequirementById(id, {
    ...input,
    title: input.title === undefined ? undefined : input.title.trim(),
  });
}

export async function removeRequirement(id: string): Promise<void> {
  await deleteRequirementById(id);
}
