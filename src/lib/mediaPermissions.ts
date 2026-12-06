const PERM_STORAGE_KEY = 'zetflix_camera_mic_permission';

let persistentStream: MediaStream | null = null;
let persistentFacingMode: 'user' | 'environment' = 'user';

function hasLiveVideoTrack(stream: MediaStream | null): boolean {
  if (!stream) return false;
  return stream.getVideoTracks().some((t) => t.readyState === 'live');
}

async function queryBrowserPermission(name: 'camera' | 'microphone'): Promise<PermissionState | null> {
  if (typeof navigator === 'undefined' || !navigator.permissions?.query) return null;
  try {
    const status = await navigator.permissions.query({ name: name as PermissionName });
    return status.state;
  } catch {
    return null;
  }
}

export function getSavedMediaPermissionState(): 'granted' | 'denied' | null {
  try {
    const raw = localStorage.getItem(PERM_STORAGE_KEY);
    if (raw === 'granted' || raw === 'denied') return raw;
  } catch {
    // Ignore storage access errors
  }
  return null;
}

export function setSavedMediaPermissionState(state: 'granted' | 'denied'): void {
  try {
    localStorage.setItem(PERM_STORAGE_KEY, state);
  } catch {
    // Ignore storage access errors
  }
}

export function releasePersistentCameraStream(): void {
  if (persistentStream) {
    persistentStream.getTracks().forEach((t) => t.stop());
    persistentStream = null;
  }
}

export function pausePersistentCameraStream(): void {
  if (!persistentStream) return;
  persistentStream.getTracks().forEach((t) => {
    t.enabled = false;
  });
}

export interface AcquireMediaOptions {
  facingMode?: 'user' | 'environment';
  forceRetry?: boolean;
}

export async function acquireCameraAndMicStream(
  options: AcquireMediaOptions = {}
): Promise<MediaStream> {
  const requestedFacing = options.facingMode ?? persistentFacingMode;

  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('Camera & microphone are not supported in this browser.');
  }

  // Reuse the already-granted live MediaStream immediately without prompting again
  if (
    hasLiveVideoTrack(persistentStream) &&
    persistentFacingMode === requestedFacing
  ) {
    persistentStream!.getTracks().forEach((t) => {
      t.enabled = true;
    });
    return persistentStream!;
  }

  // Avoid repeatedly nagging if permission was explicitly denied unless user tapped Retry
  if (!options.forceRetry) {
    const camState = await queryBrowserPermission('camera');
    if (camState === 'denied' || (!camState && getSavedMediaPermissionState() === 'denied')) {
      throw new Error('Camera & mic permission blocked. Allow once in browser settings or tap Retry.');
    }
    if (camState === 'granted') {
      setSavedMediaPermissionState('granted');
    }
  }

  // Release previous lens stream before opening another facingMode
  if (persistentStream && persistentFacingMode !== requestedFacing) {
    releasePersistentCameraStream();
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: requestedFacing },
      audio: true,
    });
    persistentStream = stream;
    persistentFacingMode = requestedFacing;
    setSavedMediaPermissionState('granted');
    return stream;
  } catch (firstErr) {
    // Fallback to video-only if microphone is busy/denied
    try {
      const videoOnlyStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: requestedFacing },
        audio: false,
      });
      persistentStream = videoOnlyStream;
      persistentFacingMode = requestedFacing;
      setSavedMediaPermissionState('granted');
      return videoOnlyStream;
    } catch {
      if (
        firstErr instanceof DOMException &&
        (firstErr.name === 'NotAllowedError' || firstErr.name === 'PermissionDeniedError')
      ) {
        setSavedMediaPermissionState('denied');
      }
      throw firstErr;
    }
  }
}
