export function canDeletePersonalAccount(
  activeSlotIds: readonly string[],
  ownerId: string
): boolean {
  return activeSlotIds.length > 1 && activeSlotIds.includes(ownerId);
}

export function removeAccountFromSlots(
  activeSlotIds: readonly string[],
  ownerId: string
): string[] {
  if (!canDeletePersonalAccount(activeSlotIds, ownerId)) {
    return [...activeSlotIds];
  }
  return activeSlotIds.filter((id) => id !== ownerId);
}

export function pickNextAvailableSlotId(
  allSlotIds: readonly string[],
  activeSlotIds: readonly string[]
): string | null {
  const activeSet = new Set(activeSlotIds);
  for (const id of allSlotIds) {
    if (!activeSet.has(id)) {
      return id;
    }
  }
  return null;
}

export function resolveDiscoveredSlots(
  existingInCloud: readonly string[],
  allSlotIds: readonly string[]
): string[] {
  const existingSet = new Set(existingInCloud);
  const ordered = allSlotIds.filter((id) => existingSet.has(id));
  if (ordered.length > 0) {
    return ordered;
  }
  return allSlotIds.length > 0 ? [allSlotIds[0]] : [];
}
