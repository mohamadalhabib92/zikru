/** Appels fermés : pas de WebRTC dans ce binaire. */
export async function prepareMedia(): Promise<void> {}
export async function releaseMedia(): Promise<void> {}
export async function setSpeaker(_on: boolean): Promise<void> {}
export async function showRoutePicker(): Promise<void> {}
export function bindRemoteAudio(_room: unknown): () => void {
  return () => {};
}
