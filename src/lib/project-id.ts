export function isLocalProjectId(id: string): boolean {
  return id.startsWith("local-");
}

export function useConvexForProject(id: string): boolean {
  return !isLocalProjectId(id);
}
