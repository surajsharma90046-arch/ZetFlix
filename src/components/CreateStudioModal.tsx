import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  FileText,
  Film,
  Globe,
  Image as ImageIcon,
  Layers,
  ListPlus,
  Loader2,
  MapPin,
  MessageSquare,
  Mic,
  MicOff,
  Monitor,
  MoreVertical,
  Music2,
  Pencil,
  Plus,
  Radio,
  RefreshCw,
  ScanFace,
  Share2,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Square,
  SquarePen,
  Sun,
  Tag,
  Timer,
  Upload,
  Users,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import type {
  AudioTrackItem,
  AuthUser,
  LiveStreamItem,
  PostItem,
  UserSettings,
  VideoItem,
} from '../types';
import { api } from '../lib/api';
import { formatDurationSeconds } from '../lib/format';
import {
  acquireCameraAndMicStream,
  pausePersistentCameraStream,
} from '../lib/mediaPermissions';
import { MediaImage } from './MediaImage';
import {
  AudioTrackSheet,
  CompactCameraAudioBar,
  useAudioPreviewPlayer,
} from './AudioTrackSheet';
import {
  CAMERA_FILTERS,
  CameraFilterControls,
  CameraFilterOverlay,
  buildCameraFilterCss,
  drawCameraFilterOverlayOnCanvas,
  getCameraFilterPreset,
} from './CameraFilterOverlay';

export interface CreateStudioDraft {
  tab?: 'video' | 'short' | 'live' | 'post';
  title?: string;
  description?: string;
  tags?: string;
}

interface CreateStudioModalProps {
  open: boolean;
  initialTab: 'video' | 'short' | 'live' | 'post';
  prefillDraft?: CreateStudioDraft | null;
  currentUser: AuthUser | null;
  deviceMode: UserSettings['interfaceMode'];
  defaultLocation?: string;
  myVideos: VideoItem[];
  onClose: () => void;
  onVideoPublished: (video: VideoItem) => void;
  onPostCreated: (post: PostItem) => void;
  onStreamStarted: (stream: LiveStreamItem) => void;
  onToast: (msg: string) => void;
}

const CATEGORIES = [
  'Coding',
  'Music',
  'Gaming',
  'Study Skills',
  'Audio mixing',
  'Video editing',
  'Tech',
  'Vlogs',
];

const ORIGINAL_AUDIO_LABEL = 'Original camera audio';

const ALLOWED_VIDEO_EXT_RE = /\.(mp4|mov|webm|mkv|avi|m4v|3gp|flv|wmv|ogg|hevc|mpeg|mpg|ts|mts|m2ts)$/i;

export function CreateStudioModal({
  open,
  initialTab,
  prefillDraft,
  currentUser,
  deviceMode,
  defaultLocation = 'India',
  myVideos,
  onClose,
  onVideoPublished,
  onPostCreated,
  onStreamStarted,
  onToast,
}: CreateStudioModalProps) {
  const [tab, setTab] = useState<'video' | 'short' | 'live' | 'post'>(initialTab);
  const [videoStep, setVideoStep] = useState<'picker' | 'details'>('picker');
  const [shortStep, setShortStep] = useState<'picker' | 'camera' | 'details'>('camera');
  const [liveStep, setLiveStep] = useState<'preview' | 'details'>('preview');

  // Video / Short details state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Coding');
  const [tags, setTags] = useState('');
  const [visibility, setVisibility] = useState<'published' | 'unlisted' | 'private'>('published');
  const [madeForKids, setMadeForKids] = useState(false);
  const [locationText, setLocationText] = useState(defaultLocation);
  const [playlistName, setPlaylistName] = useState('');
  const [paidPromotion, setPaidPromotion] = useState(false);
  const [relatedVideoId, setRelatedVideoId] = useState('');
  const [allowComments, setAllowComments] = useState(true);
  const [allowRemixing, setAllowRemixing] = useState(true);
  const [aiContentLabel, setAiContentLabel] = useState(false);
  const [showMoreDetails, setShowMoreDetails] = useState(false);
  const [expandedRow, setExpandedRow] = useState<string | null>(null);

  // Media upload state
  const [videoUrl, setVideoUrl] = useState('');
  const [primeVideoUrl, setPrimeVideoUrl] = useState('');
  const [qualityStatus, setQualityStatus] = useState('');
  const [localPreviewUrl, setLocalPreviewUrl] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [duration, setDuration] = useState('');
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadPhase, setUploadPhase] = useState<'idle' | 'uploading' | 'converting' | 'ready'>('idle');
  const [mediaSourceKind, setMediaSourceKind] = useState<'camera' | 'gallery' | null>(null);
  const [pendingPublishVis, setPendingPublishVis] = useState<'published' | 'unlisted' | 'private' | null>(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Short camera + live camera shared hardware state
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [cameraError, setCameraError] = useState('');
  const [recording, setRecording] = useState(false);
  const [recordSecs, setRecordSecs] = useState(0);
  const [shortMaxSecs, setShortMaxSecs] = useState<15 | 60>(15);
  const [shortTimerDelay, setShortTimerDelay] = useState<0 | 3 | 10>(0);
  const [countdownSecs, setCountdownSecs] = useState<number | null>(null);
  const [shortSpeed, setShortSpeed] = useState<0.5 | 1 | 1.5 | 2>(1);
  const [shortRetouch, setShortRetouch] = useState(false);
  const [shortRightExpanded, setShortRightExpanded] = useState(true);
  const [selectedEffectId, setSelectedEffectId] = useState('none');
  const [filterIntensity, setFilterIntensity] = useState(85);
  const [selectedAudioTrack, setSelectedAudioTrack] = useState<AudioTrackItem | null>(null);
  const [soundSheetOpen, setSoundSheetOpen] = useState(false);
  const [effectsSheetOpen, setEffectsSheetOpen] = useState(false);

  // Live preview & settings state
  const [liveTitle, setLiveTitle] = useState('');
  const [liveCategory, setLiveCategory] = useState('Coding');
  const [liveDesc, setLiveDesc] = useState('');
  const [liveThumbUrl, setLiveThumbUrl] = useState('');
  const [liveVisibility, setLiveVisibility] = useState<'published' | 'unlisted' | 'private'>('published');
  const [liveMadeForKids, setLiveMadeForKids] = useState(false);
  const [liveInviteGuests, setLiveInviteGuests] = useState(false);
  const [liveReactMode, setLiveReactMode] = useState<'Allow eligible channels' | 'Off'>('Allow eligible channels');
  const [liveLocation, setLiveLocation] = useState(defaultLocation);
  const [liveScreencast, setLiveScreencast] = useState(false);
  const [liveScheduled, setLiveScheduled] = useState(false);
  const [liveMicMuted, setLiveMicMuted] = useState(false);
  const [liveHideVideo, setLiveHideVideo] = useState(false);
  const [liveAspect, setLiveAspect] = useState<'9:16' | '16:9'>('9:16');
  const [liveToolbarExpanded, setLiveToolbarExpanded] = useState(false);
  const [liveRetouch, setLiveRetouch] = useState(false);
  const [liveLighting, setLiveLighting] = useState(false);
  const [liveEffectId, setLiveEffectId] = useState('none');
  const [liveFilterIntensity, setLiveFilterIntensity] = useState(85);
  const [liveFiltersOpen, setLiveFiltersOpen] = useState(false);
  const [liveExpandedRow, setLiveExpandedRow] = useState<string | null>(null);

  // Post state
  const [postType, setPostType] = useState<PostItem['postType']>('text');
  const [postContent, setPostContent] = useState('');
  const [postImageUrl, setPostImageUrl] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [correctOptionIdx, setCorrectOptionIdx] = useState(0);
  const [quizExplanation, setQuizExplanation] = useState('');
  const [attachedVideoId, setAttachedVideoId] = useState(myVideos[0]?.id ?? '');

  // Refs
  const cameraVideoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const canvasLoopRef = useRef<number | null>(null);
  const recordTimerRef = useRef<number | null>(null);
  const countdownTimerRef = useRef<number | null>(null);
  const uploadAbortRef = useRef<AbortController | null>(null);
  const uploadSeqRef = useRef(0);
  const pendingVideoFileRef = useRef<File | null>(null);
  const localPreviewRef = useRef('');
  const customThumbSetRef = useRef(false);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const audioPlayer = useAudioPreviewPlayer();

  const isDesktopMode =
    deviceMode === 'desktop' ||
    (deviceMode === 'auto' && typeof window !== 'undefined' && window.innerWidth > 1060);

  const selectedEffect = getCameraFilterPreset(selectedEffectId);
  const selectedSound = selectedAudioTrack
    ? `${selectedAudioTrack.title} — ${selectedAudioTrack.artist}`
    : ORIGINAL_AUDIO_LABEL;

  const stopCameraTracks = () => {
    if (canvasLoopRef.current) {
      cancelAnimationFrame(canvasLoopRef.current);
      canvasLoopRef.current = null;
    }
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (countdownTimerRef.current) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // Ignore stop errors
      }
    }
    pausePersistentCameraStream();
    cameraStreamRef.current = null;
    setRecording(false);
    setRecordSecs(0);
    setCountdownSecs(null);
  };

  const revokeLocalPreview = () => {
    if (localPreviewRef.current) {
      URL.revokeObjectURL(localPreviewRef.current);
      localPreviewRef.current = '';
    }
    setLocalPreviewUrl('');
  };

  const resetAllDrafts = () => {
    uploadAbortRef.current?.abort();
    uploadAbortRef.current = null;
    uploadSeqRef.current += 1;
    pendingVideoFileRef.current = null;
    setMediaSourceKind(null);
    customThumbSetRef.current = false;
    revokeLocalPreview();
    setVideoStep('picker');
    setShortStep('camera');
    setLiveStep('preview');
    setTitle('');
    setDescription('');
    setTags('');
    setVisibility('published');
    setMadeForKids(false);
    setLocationText(defaultLocation);
    setPlaylistName('');
    setPaidPromotion(false);
    setRelatedVideoId('');
    setAllowComments(true);
    setAllowRemixing(true);
    setAiContentLabel(false);
    setShowMoreDetails(false);
    setExpandedRow(null);
    setVideoUrl('');
    setPrimeVideoUrl('');
    setQualityStatus('');
    setThumbnailUrl('');
    setDuration('');
    setUploadProgress(null);
    setUploadPhase('idle');
    setPendingPublishVis(null);
    setMoreMenuOpen(false);
    setError('');
    setSoundSheetOpen(false);
    setEffectsSheetOpen(false);
    setLiveFiltersOpen(false);
    setSelectedAudioTrack(null);
    audioPlayer.stopAudio();
    setLiveExpandedRow(null);
  };

  useEffect(() => {
    const onDocMouseDown = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, []);

  useEffect(() => {
    if (open) {
      const startTab = prefillDraft?.tab ?? initialTab;
      setTab(startTab);
      setVideoStep('picker');
      setShortStep(isDesktopMode ? 'picker' : 'camera');
      setLiveStep('preview');
      setError('');
      setMoreMenuOpen(false);
      setLocationText(defaultLocation);
      setLiveLocation(defaultLocation);
      setLiveTitle(
        currentUser ? `${currentUser.name} is live!` : 'ZetFlix Creator is live!'
      );
      if (myVideos[0]?.id && !attachedVideoId) {
        setAttachedVideoId(myVideos[0].id);
      }
      if (prefillDraft) {
        if (prefillDraft.title) setTitle(prefillDraft.title);
        if (prefillDraft.description) setDescription(prefillDraft.description);
        if (prefillDraft.tags) setTags(prefillDraft.tags);
      }
    } else {
      audioPlayer.stopAudio();
      stopCameraTracks();
      resetAllDrafts();
    }
  }, [open, initialTab, prefillDraft]);

  // Automatic camera start for Short camera mode & Live camera preview mode
  const shouldRunCamera =
    open &&
    ((tab === 'short' && shortStep === 'camera') ||
      (tab === 'live' && liveStep === 'preview' && !liveHideVideo && !liveScreencast));

  const startCameraPreview = async (forceRetry = false) => {
    setCameraError('');
    try {
      const stream = await acquireCameraAndMicStream({ facingMode, forceRetry });
      cameraStreamRef.current = stream;
      if (cameraVideoRef.current) {
        cameraVideoRef.current.srcObject = stream;
        cameraVideoRef.current.muted = true;
        cameraVideoRef.current.play().catch(() => {});
      }
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Camera access unavailable — tap Add to choose a video from your gallery.';
      setCameraError(msg);
    }
  };

  useEffect(() => {
    if (!shouldRunCamera) {
      if (!recording) {
        pausePersistentCameraStream();
        cameraStreamRef.current = null;
      }
      return;
    }
    if (recording && cameraStreamRef.current) return;

    let cancelled = false;
    const initCamera = async () => {
      setCameraError('');
      try {
        const stream = await acquireCameraAndMicStream({ facingMode });
        if (cancelled) {
          pausePersistentCameraStream();
          return;
        }
        cameraStreamRef.current = stream;
        if (cameraVideoRef.current) {
          cameraVideoRef.current.srcObject = stream;
          cameraVideoRef.current.muted = true;
          cameraVideoRef.current.play().catch(() => {});
        }
      } catch (err) {
        if (!cancelled) {
          setCameraError(
            err instanceof Error && err.message
              ? err.message
              : 'Camera access unavailable — tap Add to choose a video from your gallery.'
          );
        }
      }
    };

    void initCamera();
    return () => {
      cancelled = true;
    };
  }, [shouldRunCamera, facingMode]);

  // Sync mute track on Live preview
  useEffect(() => {
    cameraStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !liveMicMuted;
    });
  }, [liveMicMuted]);

  // Auto-publish if user tapped Upload while file was still uploading/converting
  useEffect(() => {
    if (pendingPublishVis && uploadPhase === 'ready' && videoUrl && !submitting) {
      const targetVis = pendingPublishVis;
      setPendingPublishVis(null);
      void executePublish(targetVis);
    }
  }, [pendingPublishVis, uploadPhase, videoUrl, submitting]);

  if (!open) return null;

  const extractMetadataAndPoster = (
    file: File,
    activeTab: typeof tab
  ): Promise<{ dur?: string; posterDataUrl?: string }> => {
    return new Promise((resolve) => {
      const objectUrl = URL.createObjectURL(file);
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.muted = true;
      video.playsInline = true;
      video.src = objectUrl;

      let settled = false;
      const done = (result: { dur?: string; posterDataUrl?: string }) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(fallbackTimer);
        URL.revokeObjectURL(objectUrl);
        resolve(result);
      };

      const fallbackTimer = window.setTimeout(() => done({}), 3000);

      video.onloadeddata = () => {
        const dur =
          Number.isFinite(video.duration) && video.duration > 0
            ? formatDurationSeconds(video.duration)
            : undefined;
        try {
          video.currentTime = Math.min(1, (video.duration || 1) * 0.2);
        } catch {
          done({ dur });
        }
      };

      video.onseeked = () => {
        const dur =
          Number.isFinite(video.duration) && video.duration > 0
            ? formatDurationSeconds(video.duration)
            : undefined;
        try {
          const canvas = document.createElement('canvas');
          const maxW = 640;
          const ratio =
            video.videoWidth && video.videoHeight
              ? video.videoHeight / video.videoWidth
              : activeTab === 'short'
                ? 16 / 9
                : 9 / 16;
          canvas.width = maxW;
          canvas.height = Math.max(180, Math.round(maxW * ratio));
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            done({ dur, posterDataUrl: canvas.toDataURL('image/jpeg', 0.82) });
            return;
          }
        } catch {
          // Ignore canvas taint
        }
        done({ dur });
      };

      video.onerror = () => done({});
    });
  };

  const uploadPickedVideoFile = async (
    file: File,
    targetTab: 'video' | 'short',
    sourceKind: 'camera' | 'gallery' = 'gallery',
    initialPendingVis: 'published' | 'unlisted' | 'private' | null = null
  ) => {
    const looksLikeVideo =
      file.type.startsWith('video/') || ALLOWED_VIDEO_EXT_RE.test(file.name || '');
    if (!looksLikeVideo) {
      setError('Please select a valid video file from your gallery.');
      return;
    }
    if (file.size <= 0) {
      setError('Selected video file is empty.');
      return;
    }
    if (file.size > 500 * 1024 * 1024) {
      setError('Video file exceeds the 500MB limit.');
      return;
    }

    uploadAbortRef.current?.abort();
    const controller = new AbortController();
    uploadAbortRef.current = controller;
    const seq = ++uploadSeqRef.current;

    pendingVideoFileRef.current = file;
    setMediaSourceKind(sourceKind);
    setError('');
    setPendingPublishVis(initialPendingVis);
    setVideoUrl('');
    setPrimeVideoUrl('');
    setQualityStatus('');
    if (!customThumbSetRef.current) setThumbnailUrl('');
    setUploadProgress(0);
    setUploadPhase('uploading');

    revokeLocalPreview();
    const preview = URL.createObjectURL(file);
    localPreviewRef.current = preview;
    setLocalPreviewUrl(preview);

    // Move straight to Add details screen just like mobile studio
    if (targetTab === 'video') {
      setVideoStep('details');
    } else {
      audioPlayer.stopAudio();
      stopCameraTracks();
      setShortStep('details');
    }

    if (!title.trim()) {
      const cleanName = file.name
        .replace(/\.[^.]+$/, '')
        .replace(/[_-]+/g, ' ')
        .replace(/^(zetflix capture|short) \d+$/i, '')
        .trim();
      if (cleanName) {
        setTitle(
          targetTab === 'short' && !cleanName.toLowerCase().includes('#shorts')
            ? `${cleanName} #shorts`
            : cleanName
        );
      }
    }

    try {
      const [uploadRes, meta] = await Promise.all([
        api.uploadFile(
          file,
          (pct) => {
            if (uploadSeqRef.current !== seq) return;
            setUploadProgress(pct);
            if (pct >= 100) setUploadPhase('converting');
          },
          controller.signal
        ),
        extractMetadataAndPoster(file, targetTab),
      ]);

      if (uploadSeqRef.current !== seq) return;

      setVideoUrl(uploadRes.url);
      setPrimeVideoUrl(uploadRes.primeUrl || '');
      setQualityStatus(uploadRes.qualityStatus || 'HD');
      setDuration(uploadRes.duration || meta.dur || (targetTab === 'short' ? '0:15' : '01:00'));

      if (!customThumbSetRef.current) {
        if (uploadRes.thumbnailUrl) {
          setThumbnailUrl(uploadRes.thumbnailUrl);
        } else if (meta.posterDataUrl) {
          try {
            const blob = await (await fetch(meta.posterDataUrl)).blob();
            const thumbFile = new File([blob], 'poster.jpg', { type: 'image/jpeg' });
            const thumbRes = await api.uploadFile(thumbFile, undefined, controller.signal);
            if (uploadSeqRef.current === seq) setThumbnailUrl(thumbRes.url);
          } catch {
            // Non-fatal
          }
        }
      }

      if (uploadSeqRef.current !== seq) return;
      setUploadProgress(100);
      setUploadPhase('ready');
      onToast(
        uploadRes.wasNormalUpscaledToHD
          ? 'Video uploaded & converted to HD!'
          : 'HD video ready to publish'
      );
    } catch (err) {
      if (uploadSeqRef.current !== seq) return;
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setPendingPublishVis(null);
      setError(err instanceof Error ? err.message : 'Video upload failed — tap Upload Short to retry');
      setUploadProgress(null);
      setUploadPhase('idle');
    }
  };

  const createCompatibleRecorder = (targetStream: MediaStream): MediaRecorder => {
    const candidates = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm;codecs=vp9',
      'video/webm',
      'video/mp4',
    ];
    for (const mime of candidates) {
      try {
        if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(mime)) {
          return new MediaRecorder(targetStream, { mimeType: mime });
        }
      } catch {
        // Try next codec
      }
    }
    return new MediaRecorder(targetStream);
  };

  const startShortRecordingNow = () => {
    const stream = cameraStreamRef.current;
    const videoEl = cameraVideoRef.current;
    if (!stream || stream.getVideoTracks().every((t) => t.readyState !== 'live')) {
      setError('Camera is not ready. Tap Retry Camera or Add to choose a video from gallery.');
      return;
    }

    setError('');
    recordedChunksRef.current = [];
    let captureStream: MediaStream = stream;

    const canvasFilterCss = buildCameraFilterCss(
      selectedEffectId,
      filterIntensity,
      shortRetouch
    );
    const needsCanvasEffects =
      Boolean(canvasFilterCss) ||
      (selectedEffect.id !== 'none' && filterIntensity > 1) ||
      Boolean(selectedEffect.emoji) ||
      facingMode === 'user';

    if (
      needsCanvasEffects &&
      videoEl &&
      videoEl.readyState >= 2 &&
      typeof HTMLCanvasElement.prototype.captureStream === 'function'
    ) {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 720;
        canvas.height = 1280;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const drawFrame = () => {
            if (!cameraStreamRef.current) return;
            const vw = videoEl.videoWidth || 720;
            const vh = videoEl.videoHeight || 1280;
            const scale = Math.max(canvas.width / vw, canvas.height / vh);
            const dw = vw * scale;
            const dh = vh * scale;
            const dx = (canvas.width - dw) / 2;
            const dy = (canvas.height - dh) / 2;

            ctx.save();
            ctx.filter = canvasFilterCss || 'none';

            if (facingMode === 'user') {
              ctx.translate(canvas.width, 0);
              ctx.scale(-1, 1);
            }
            ctx.drawImage(videoEl, dx, dy, dw, dh);
            ctx.restore();

            drawCameraFilterOverlayOnCanvas(
              ctx,
              canvas.width,
              canvas.height,
              selectedEffectId,
              filterIntensity
            );

            if (selectedEffect.emoji && filterIntensity > 5) {
              ctx.save();
              ctx.globalAlpha = Math.max(0.25, filterIntensity / 100);
              ctx.font = '88px sans-serif';
              ctx.textAlign = 'center';
              ctx.fillText(selectedEffect.emoji, canvas.width - 110, 180);
              ctx.restore();
            }
            canvasLoopRef.current = requestAnimationFrame(drawFrame);
          };
          drawFrame();
          const canvasStream = canvas.captureStream(30);
          stream.getAudioTracks().forEach((t) => {
            if (t.readyState === 'live') canvasStream.addTrack(t);
          });
          captureStream = canvasStream;
        }
      } catch {
        captureStream = stream;
      }
    }

    let rec: MediaRecorder;
    try {
      rec = createCompatibleRecorder(captureStream);
    } catch {
      if (canvasLoopRef.current) {
        cancelAnimationFrame(canvasLoopRef.current);
        canvasLoopRef.current = null;
      }
      try {
        rec = createCompatibleRecorder(stream);
      } catch {
        setError('Video recording is not supported on this device browser. Use Add to pick a video.');
        return;
      }
    }

    rec.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        recordedChunksRef.current.push(ev.data);
      }
    };
    rec.onstop = () => {
      if (canvasLoopRef.current) {
        cancelAnimationFrame(canvasLoopRef.current);
        canvasLoopRef.current = null;
      }
      if (recordTimerRef.current) {
        window.clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
      setRecording(false);

      const chunks = recordedChunksRef.current;
      const totalSize = chunks.reduce((sum, c) => sum + c.size, 0);
      if (chunks.length === 0 || totalSize === 0) {
        setError('Recording was empty. Hold Record for at least 1 second or tap Add to pick a video.');
        return;
      }
      const rawMime = (rec.mimeType || chunks[0]?.type || 'video/webm').split(';')[0] || 'video/webm';
      const ext = rawMime.includes('mp4') ? 'mp4' : 'webm';
      const blob = new Blob(chunks, { type: rawMime });
      const file = new File([blob], `Short_${Date.now()}.${ext}`, { type: rawMime });
      void uploadPickedVideoFile(file, 'short', 'camera');
    };

    recorderRef.current = rec;
    try {
      rec.start(250);
    } catch {
      rec.start();
    }
    setRecording(true);
    setRecordSecs(0);

    recordTimerRef.current = window.setInterval(() => {
      setRecordSecs((prev) => {
        const next = prev + 1;
        if (next >= shortMaxSecs) {
          if (recorderRef.current && recorderRef.current.state !== 'inactive') {
            try {
              if (recorderRef.current.state === 'recording') recorderRef.current.requestData();
            } catch {
              // Ignore
            }
            recorderRef.current.stop();
          }
          return shortMaxSecs;
        }
        return next;
      });
    }, 1000);
  };

  const handleToggleShortRecord = () => {
    if (recording && recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        if (recorderRef.current.state === 'recording') {
          recorderRef.current.requestData();
        }
      } catch {
        // Ignore requestData errors
      }
      recorderRef.current.stop();
      return;
    }
    if (countdownSecs !== null) return;
    if (shortTimerDelay > 0) {
      setCountdownSecs(shortTimerDelay);
      let rem = shortTimerDelay;
      countdownTimerRef.current = window.setInterval(() => {
        rem -= 1;
        if (rem <= 0) {
          if (countdownTimerRef.current) window.clearInterval(countdownTimerRef.current);
          countdownTimerRef.current = null;
          setCountdownSecs(null);
          startShortRecordingNow();
        } else {
          setCountdownSecs(rem);
        }
      }, 1000);
    } else {
      startShortRecordingNow();
    }
  };

  const handleImageUpload = async (file: File, setter: (url: string) => void) => {
    setError('');
    try {
      const res = await api.uploadFile(file);
      setter(res.url);
      onToast('Image uploaded');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed');
    }
  };

  const executePublish = async (targetVisibility: 'published' | 'unlisted' | 'private') => {
    const isShortMode = tab === 'short';
    const finalTitle =
      title.trim() ||
      (isShortMode ? 'My New Short #shorts' : 'New ZetFlix Video');

    if (!videoUrl.trim()) {
      setError('Please record a video with the camera or choose a video file first.');
      scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const extraMetaLines = [
        description.trim(),
        locationText.trim() && locationText.trim() !== defaultLocation
          ? `Location: ${locationText.trim()}`
          : '',
        playlistName.trim() ? `Playlist: ${playlistName.trim()}` : '',
        paidPromotion ? 'Includes paid promotion' : '',
        aiContentLabel ? 'Altered or synthetic content' : '',
        madeForKids ? 'Audience: Made for kids' : '',
        relatedVideoId ? `Related video ID: ${relatedVideoId}` : '',
        isShortMode && selectedAudioTrack ? `Sound: ${selectedSound}` : '',
      ].filter(Boolean);

      const res = await api.publishVideo({
        title: finalTitle,
        description: extraMetaLines.join('\n'),
        videoUrl: videoUrl.trim(),
        ...(primeVideoUrl ? { primeVideoUrl } : {}),
        ...(qualityStatus ? { qualityStatus } : {}),
        thumbnailUrl: thumbnailUrl.trim(),
        duration: duration.trim() || (isShortMode ? '0:15' : '01:00'),
        category,
        tags: [
          ...tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          ...(playlistName.trim() ? [playlistName.trim().toLowerCase()] : []),
        ],
        isShort: isShortMode,
        visibility: targetVisibility,
      });

      onVideoPublished(res.video);
      onToast(
        targetVisibility === 'published'
          ? `${isShortMode ? 'Short' : 'Video'} uploaded & live!`
          : `Saved as ${targetVisibility === 'private' ? 'draft / private' : 'unlisted'}`
      );
      resetAllDrafts();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish');
      scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleClickPublish = (targetVis: 'published' | 'private') => {
    const effectiveVis: 'published' | 'unlisted' | 'private' =
      targetVis === 'private' ? 'private' : visibility;
    if (uploadPhase === 'uploading' || uploadPhase === 'converting') {
      setPendingPublishVis(effectiveVis);
      onToast('Finishing HD upload — publishing automatically...');
      return;
    }
    if (!videoUrl.trim() && pendingVideoFileRef.current) {
      void uploadPickedVideoFile(
        pendingVideoFileRef.current,
        tab === 'short' ? 'short' : 'video',
        mediaSourceKind ?? 'camera',
        effectiveVis
      );
      onToast('Uploading your recorded video — publishing automatically...');
      return;
    }
    if (!videoUrl.trim()) {
      setError('Please record a video with the camera or choose a video from gallery first.');
      scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    void executePublish(effectiveVis);
  };

  const handleStartLive = async () => {
    setError('');
    const finalLiveTitle =
      liveTitle.trim() || (currentUser ? `${currentUser.name} is live!` : 'Live on ZetFlix');
    setSubmitting(true);
    try {
      const notes = [
        liveDesc.trim(),
        liveLocation ? `Location: ${liveLocation}` : '',
        liveScreencast ? 'Mode: Screencast' : '',
        liveInviteGuests ? 'Go Live Together enabled' : '',
        liveScheduled ? 'Scheduled live broadcast' : '',
        `Ratio: ${liveAspect}`,
      ]
        .filter(Boolean)
        .join('\n');

      const res = await api.startStream({
        title: finalLiveTitle,
        description: notes,
        category: liveCategory,
        ...(liveThumbUrl ? { thumbnailUrl: liveThumbUrl } : {}),
      });
      stopCameraTracks();
      onStreamStarted(res.stream);
      onToast('You are now LIVE!');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start live stream');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!postContent.trim()) {
      setError('Post text is required.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.createPost({
        postType,
        content: postContent.trim(),
        imageUrl: postType === 'image' ? postImageUrl.trim() : undefined,
        attachedVideoId: postType === 'video' ? attachedVideoId : undefined,
        pollOptions: postType === 'poll' || postType === 'quiz' ? pollOptions : undefined,
        correctOptionIndex: postType === 'quiz' ? correctOptionIdx : undefined,
        quizExplanation: postType === 'quiz' ? quizExplanation : undefined,
      });
      onPostCreated(res.post);
      onToast('Community post published!');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create post');
    } finally {
      setSubmitting(false);
    }
  };

  const switchModeTab = (nextTab: 'video' | 'short' | 'live' | 'post') => {
    setError('');
    setMoreMenuOpen(false);
    setSoundSheetOpen(false);
    setEffectsSheetOpen(false);
    setLiveFiltersOpen(false);
    if (nextTab !== 'short') {
      audioPlayer.stopAudio();
    }
    if (nextTab !== 'short' && nextTab !== 'live') {
      stopCameraTracks();
    }
    setTab(nextTab);
    if (nextTab === 'video' && !videoUrl && !localPreviewUrl) setVideoStep('picker');
    if (nextTab === 'short' && !videoUrl && !localPreviewUrl) {
      setShortStep(isDesktopMode ? 'picker' : 'camera');
    }
    if (nextTab === 'live') setLiveStep('preview');
  };

  // Multi-device adaptive container:
  // Android & iPhone -> native fullscreen edge-to-edge studio
  // Tablet -> centered 2xl studio modal
  // Laptop / Desktop -> centered 4xl spacious studio modal
  const isForcedMobile = deviceMode === 'android' || deviceMode === 'ios';
  const shellClass = isForcedMobile
    ? 'w-full h-full rounded-none border-0'
    : deviceMode === 'tablet'
      ? 'w-full max-w-2xl h-[90vh] rounded-2xl border border-white/15 shadow-2xl'
      : 'w-full h-full md:h-auto md:max-h-[92vh] md:max-w-3xl lg:max-w-4xl md:rounded-2xl md:border md:border-white/15 shadow-2xl';

  const outerPadClass = isForcedMobile ? 'p-0' : 'p-0 md:p-4';

  const modeSwitcher = (
    <div className="shrink-0 px-4 py-2.5 bg-[#0f0f0f]/95 border-t border-white/10 flex items-center justify-center gap-2">
      {[
        { id: 'video', label: 'Video' },
        { id: 'short', label: 'Short' },
        { id: 'live', label: 'Live' },
        { id: 'post', label: 'Post' },
      ].map((m) => {
        const active = tab === m.id;
        return (
          <button
            key={m.id}
            type="button"
            onClick={() => switchModeTab(m.id as typeof tab)}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              active
                ? 'bg-white text-black'
                : 'text-neutral-400 hover:text-white hover:bg-white/10'
            }`}
          >
            {m.label}
          </button>
        );
      })}
    </div>
  );

  const liveVideoCssFilter = buildCameraFilterCss(
    liveEffectId,
    liveFilterIntensity,
    liveRetouch,
    liveLighting
  );

  const shortCameraCssFilter = buildCameraFilterCss(
    selectedEffectId,
    filterIntensity,
    shortRetouch
  );

  const isAddDetailsScreen =
    (tab === 'video' && videoStep === 'details') ||
    (tab === 'short' && shortStep === 'details');

  return (
    <div
      className={`fixed inset-x-0 top-0 bottom-0 pb-[env(safe-area-inset-bottom)] z-[60] flex items-center justify-center bg-black/85 backdrop-blur-sm ${outerPadClass}`}
    >
      <div className={`bg-[#0f0f0f] text-white overflow-hidden flex flex-col relative ${shellClass}`}>
        {/* ================================================================
            VIEW 1: SHORT CAMERA CAPTURE (Auto Camera + Effects + Add Gallery)
           ================================================================ */}
        {tab === 'short' && shortStep === 'camera' && (
          <div className="flex-1 flex flex-col min-h-0 bg-black relative">
            {/* Recording Progress Bar */}
            <div className="absolute top-2 inset-x-3 z-30 h-1 rounded-full bg-white/25 overflow-hidden">
              <div
                className="h-full bg-red-500 transition-all"
                style={{ width: `${Math.min(100, (recordSecs / shortMaxSecs) * 100)}%` }}
              />
            </div>

            {/* Live Camera Feed */}
            <div className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden bg-[#121212]">
              {cameraError ? (
                <div className="px-6 text-center space-y-4 max-w-sm">
                  <VideoOff className="w-12 h-12 text-neutral-500 mx-auto" />
                  <p className="text-sm text-neutral-300">{cameraError}</p>
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => void startCameraPreview(true)}
                      className="px-4 py-2.5 rounded-full bg-[#272727] hover:bg-[#383838] text-white text-xs font-bold cursor-pointer"
                    >
                      Retry Camera
                    </button>
                    <label className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-black text-xs font-bold cursor-pointer">
                      <ImageIcon className="w-4 h-4" />
                      <span>Add Video from Gallery</span>
                      <input
                        type="file"
                        accept="video/*,.mp4,.mov,.webm,.mkv,.avi,.m4v,.3gp,.hevc,.mpeg,.mpg,.ts,.mts,.m2ts"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          if (f) void uploadPickedVideoFile(f, 'short', 'gallery');
                        }}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>
              ) : (
                <video
                  ref={cameraVideoRef}
                  autoPlay
                  playsInline
                  muted
                  style={{
                    filter: shortCameraCssFilter,
                    transform: facingMode === 'user' ? 'scaleX(-1)' : undefined,
                  }}
                  className="w-full h-full object-cover"
                />
              )}

              <CameraFilterOverlay
                presetId={selectedEffectId}
                intensity={filterIntensity}
                retouch={shortRetouch}
                hidden={Boolean(cameraError)}
                labelPositionClass={selectedAudioTrack ? 'bottom-32 left-3.5' : 'top-20 left-3.5'}
              />

              {/* Short Camera Error Banner */}
              {error && !cameraError && (
                <div className="absolute top-16 inset-x-4 z-30 px-3.5 py-2 rounded-xl bg-red-600/90 text-white text-xs font-medium text-center shadow-lg">
                  {error}
                </div>
              )}

              {/* Countdown Overlay */}
              {countdownSecs !== null && (
                <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-40">
                  <span className="text-7xl font-black text-white drop-shadow-2xl animate-pulse">
                    {countdownSecs}
                  </span>
                </div>
              )}

              {/* Top Camera Bar: X | Add Sound | Effects */}
              <div className="absolute top-5 inset-x-3 z-20 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    audioPlayer.stopAudio();
                    stopCameraTracks();
                    onClose();
                  }}
                  className="w-10 h-10 rounded-full bg-black/55 backdrop-blur-md flex items-center justify-center text-white cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setEffectsSheetOpen(false);
                    setSoundSheetOpen((s) => !s);
                  }}
                  className={`px-4 py-2 rounded-full backdrop-blur-md text-xs font-semibold text-white flex items-center gap-2 max-w-[58%] truncate cursor-pointer border ${
                    selectedAudioTrack
                      ? 'bg-red-600/80 border-red-300/50'
                      : 'bg-black/55 border-white/15'
                  }`}
                >
                  <Music2 className="w-4 h-4 shrink-0" />
                  <span className="truncate">
                    {selectedAudioTrack ? selectedAudioTrack.title : 'Add sound'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSoundSheetOpen(false);
                    setEffectsSheetOpen((e) => !e);
                  }}
                  className={`w-10 h-10 rounded-full backdrop-blur-md flex items-center justify-center cursor-pointer border ${
                    effectsSheetOpen || selectedEffectId !== 'none'
                      ? 'bg-fuchsia-600/80 border-fuchsia-300 text-white'
                      : 'bg-black/55 border-white/20 text-white'
                  }`}
                  aria-label="Camera filter overlay"
                >
                  <Sparkles className="w-5 h-5" />
                </button>
              </div>

              {/* Active Audio Mini-Player on Preview Screen */}
              {selectedAudioTrack && !soundSheetOpen && (
                <CompactCameraAudioBar
                  selectedTrack={selectedAudioTrack}
                  player={audioPlayer}
                  onOpenSheet={() => {
                    setEffectsSheetOpen(false);
                    setSoundSheetOpen(true);
                  }}
                  onClearTrack={() => {
                    audioPlayer.stopAudio();
                    setSelectedAudioTrack(null);
                    onToast('Reverted to original camera audio');
                  }}
                />
              )}

              {/* Right Vertical Camera Tools Pill */}
              <div className="absolute right-3 top-20 z-20 flex flex-col items-center gap-2.5 py-2.5 px-1.5 rounded-full bg-black/50 backdrop-blur-md border border-white/10">
                <button
                  type="button"
                  onClick={() => setFacingMode((m) => (m === 'user' ? 'environment' : 'user'))}
                  className="w-9 h-9 rounded-full flex items-center justify-center text-white hover:bg-white/15 cursor-pointer"
                  title="Flip camera"
                >
                  <RefreshCw className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = shortTimerDelay === 0 ? 3 : shortTimerDelay === 3 ? 10 : 0;
                    setShortTimerDelay(next);
                    onToast(next === 0 ? 'Timer: Off' : `Timer: ${next}s`);
                  }}
                  className="w-9 h-9 rounded-full flex flex-col items-center justify-center text-white hover:bg-white/15 cursor-pointer relative"
                  title="Timer"
                >
                  <Timer className="w-5 h-5" />
                  {shortTimerDelay > 0 && (
                    <span className="text-[9px] font-bold text-amber-300 leading-none">
                      {shortTimerDelay}s
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShortMaxSecs((s) => (s === 15 ? 60 : 15))}
                  className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-extrabold text-white hover:bg-white/15 cursor-pointer"
                  title="Recording duration"
                >
                  {shortMaxSecs}s
                </button>

                {shortRightExpanded && (
                  <>
                    <button
                      type="button"
                      onClick={() => setEffectsSheetOpen((e) => !e)}
                      className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer ${
                        selectedEffectId !== 'none' ? 'bg-fuchsia-500 text-white' : 'text-white hover:bg-white/15'
                      }`}
                      title="Color & Emoji Effects"
                    >
                      <Sparkles className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const speeds: Array<0.5 | 1 | 1.5 | 2> = [0.5, 1, 1.5, 2];
                        const next = speeds[(speeds.indexOf(shortSpeed) + 1) % speeds.length];
                        setShortSpeed(next);
                        onToast(`Speed: ${next}x`);
                      }}
                      className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-extrabold text-white hover:bg-white/15 cursor-pointer"
                      title="Speed"
                    >
                      {shortSpeed}x
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShortRetouch((r) => !r);
                        onToast(!shortRetouch ? 'Retouch On' : 'Retouch Off');
                      }}
                      className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer ${
                        shortRetouch ? 'bg-sky-500 text-black' : 'text-white hover:bg-white/15'
                      }`}
                      title="Retouch"
                    >
                      <ScanFace className="w-5 h-5" />
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setShortRightExpanded((ex) => !ex)}
                  className="w-9 h-7 rounded-full flex items-center justify-center text-white hover:bg-white/15 cursor-pointer"
                  title={shortRightExpanded ? 'Collapse tools' : 'Expand tools'}
                >
                  {shortRightExpanded ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>
              </div>

              {/* Bottom Camera Dock: Add (Gallery) | Record | Color & Filter Overlay Controls */}
              <div className="absolute bottom-3 inset-x-3 z-20 flex flex-col gap-3">
                {effectsSheetOpen && (
                  <CameraFilterControls
                    presetId={selectedEffectId}
                    intensity={filterIntensity}
                    onSelectPreset={setSelectedEffectId}
                    onChangeIntensity={setFilterIntensity}
                    onClose={() => setEffectsSheetOpen(false)}
                  />
                )}

                <div className="flex items-center justify-between gap-3 px-2">
                  {/* Left: Native "Add" Gallery Picker */}
                  <label className="flex flex-col items-center gap-1 cursor-pointer shrink-0">
                    <span className="w-12 h-12 rounded-xl bg-white/15 backdrop-blur-md border border-white/35 flex items-center justify-center text-white hover:bg-white/25 transition-colors">
                      <Plus className="w-5 h-5" />
                    </span>
                    <span className="text-[11px] font-semibold text-white drop-shadow">Add</span>
                    <input
                      type="file"
                      accept="video/*,.mp4,.mov,.webm,.mkv,.avi,.m4v,.3gp,.hevc,.mpeg,.mpg,.ts,.mts,.m2ts"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (f) void uploadPickedVideoFile(f, 'short', 'gallery');
                      }}
                      className="sr-only"
                    />
                  </label>

                  {/* Center: Big Record / Stop Circle */}
                  <button
                    type="button"
                    onClick={handleToggleShortRecord}
                    className="w-[74px] h-[74px] rounded-full border-4 border-white flex items-center justify-center cursor-pointer shadow-2xl shrink-0"
                    aria-label={recording ? 'Stop recording' : 'Record Short'}
                  >
                    {recording ? (
                      <span className="w-7 h-7 rounded-md bg-red-600" />
                    ) : (
                      <span className="w-[58px] h-[58px] rounded-full bg-white hover:bg-red-500 transition-colors" />
                    )}
                  </button>

                  {/* Right: Quick Filter Overlay Circles */}
                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar max-w-[140px]">
                    {CAMERA_FILTERS.slice(1, 5).map((ef) => (
                      <button
                        key={ef.id}
                        type="button"
                        onClick={() =>
                          setSelectedEffectId((prev) => (prev === ef.id ? 'none' : ef.id))
                        }
                        className={`w-10 h-10 rounded-full bg-gradient-to-br ${ef.swatch} shrink-0 border-2 flex items-center justify-center text-sm cursor-pointer ${
                          selectedEffectId === ef.id ? 'border-white scale-110' : 'border-white/40'
                        }`}
                        title={ef.label}
                      >
                        {ef.emoji || ef.label.slice(0, 1)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {modeSwitcher}
          </div>
        )}

        {/* ================================================================
            VIEW 2: LIVE CAMERA PREVIEW (Matches Screenshot 171308)
           ================================================================ */}
        {tab === 'live' && liveStep === 'preview' && (
          <div className="flex-1 flex flex-col min-h-0 bg-black relative">
            <div className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden bg-[#141414]">
              {/* Aspect-ratio responsive preview frame (9:16 vs 16:9) */}
              <div
                className={`relative flex items-center justify-center overflow-hidden bg-[#1c1411] transition-all ${
                  liveAspect === '16:9'
                    ? 'w-full max-w-2xl aspect-video rounded-xl border border-white/15'
                    : 'w-full h-full'
                }`}
              >
                {liveHideVideo || cameraError ? (
                  <div className="flex flex-col items-center justify-center gap-3 p-6 text-center">
                    <MediaImage
                      src={currentUser?.avatarUrl}
                      alt={currentUser?.name || 'Creator'}
                      fallbackType="avatar"
                      className="w-24 h-24 rounded-full object-cover border-2 border-white/25"
                    />
                    <span className="text-xs text-neutral-300 max-w-xs">
                      {liveScreencast
                        ? 'Screencast Mode Enabled'
                        : liveHideVideo
                          ? 'Camera Hidden'
                          : cameraError}
                    </span>
                    {!liveHideVideo && !liveScreencast && cameraError && (
                      <button
                        type="button"
                        onClick={() => void startCameraPreview(true)}
                        className="px-4 py-2 rounded-full bg-white text-black text-xs font-bold cursor-pointer"
                      >
                        Retry Camera
                      </button>
                    )}
                  </div>
                ) : (
                  <video
                    ref={cameraVideoRef}
                    autoPlay
                    playsInline
                    muted
                    style={{
                      filter: liveVideoCssFilter,
                      transform: facingMode === 'user' ? 'scaleX(-1)' : undefined,
                    }}
                    className="w-full h-full object-cover"
                  />
                )}

                <CameraFilterOverlay
                  presetId={liveEffectId}
                  intensity={liveFilterIntensity}
                  retouch={liveRetouch}
                  lighting={liveLighting}
                  hidden={liveHideVideo || Boolean(cameraError)}
                  labelPositionClass="top-16 left-3.5"
                />
              </div>

              {/* Top Bar: X & Share */}
              <div className="absolute top-4 inset-x-3 z-20 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    stopCameraTracks();
                    onClose();
                  }}
                  className="w-10 h-10 rounded-full bg-black/55 backdrop-blur-md flex items-center justify-center text-white cursor-pointer"
                  aria-label="Close live preview"
                >
                  <X className="w-5 h-5" />
                </button>
                <span className="px-3 py-1 rounded-full bg-black/55 backdrop-blur-md text-[11px] font-bold text-white border border-white/15">
                  {liveAspect}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(window.location.href).catch(() => {});
                    onToast('Live invite link copied');
                  }}
                  className="w-10 h-10 rounded-full bg-black/55 backdrop-blur-md flex items-center justify-center text-white cursor-pointer"
                  aria-label="Share live link"
                >
                  <Share2 className="w-5 h-5" />
                </button>
              </div>

              {/* Right Vertical Live Settings Toolbar: Flip, Mute, Hide Video, 16:9/9:16 Rotate, Open/Close More */}
              <div className="absolute right-3 top-20 z-20 flex flex-col items-center gap-2 py-2.5 px-1.5 rounded-full bg-black/55 backdrop-blur-md border border-white/15">
                <button
                  type="button"
                  onClick={() => setFacingMode((m) => (m === 'user' ? 'environment' : 'user'))}
                  className="w-9 h-9 rounded-full flex items-center justify-center text-white hover:bg-white/15 cursor-pointer"
                  title="Flip Camera"
                >
                  <RefreshCw className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLiveMicMuted((m) => !m);
                    onToast(!liveMicMuted ? 'Microphone muted' : 'Microphone unmuted');
                  }}
                  className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer ${
                    liveMicMuted ? 'bg-red-600 text-white' : 'text-white hover:bg-white/15'
                  }`}
                  title={liveMicMuted ? 'Unmute Mic' : 'Mute Mic'}
                >
                  {liveMicMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLiveHideVideo((h) => !h);
                    onToast(!liveHideVideo ? 'Camera video hidden' : 'Camera video shown');
                  }}
                  className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer ${
                    liveHideVideo ? 'bg-red-600 text-white' : 'text-white hover:bg-white/15'
                  }`}
                  title={liveHideVideo ? 'Show Video' : 'Hide Video'}
                >
                  {liveHideVideo ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = liveAspect === '9:16' ? '16:9' : '9:16';
                    setLiveAspect(next);
                    onToast(`Live screen rotated to ${next}`);
                  }}
                  className="w-9 h-9 rounded-full flex flex-col items-center justify-center text-white hover:bg-white/15 cursor-pointer"
                  title="Switch 9:16 / 16:9"
                >
                  {liveAspect === '9:16' ? (
                    <Smartphone className="w-4 h-4" />
                  ) : (
                    <Monitor className="w-4 h-4" />
                  )}
                  <span className="text-[9px] font-bold leading-none mt-0.5">{liveAspect}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setLiveFiltersOpen((o) => !o)}
                  className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer ${
                    liveFiltersOpen || liveEffectId !== 'none'
                      ? 'bg-fuchsia-500 text-white'
                      : 'text-white hover:bg-white/15'
                  }`}
                  title="Camera Filter Overlay"
                >
                  <Sparkles className="w-4 h-4" />
                </button>

                {liveToolbarExpanded && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setLiveRetouch((r) => !r);
                        onToast(!liveRetouch ? 'Retouch On' : 'Retouch Off');
                      }}
                      className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer ${
                        liveRetouch ? 'bg-sky-500 text-black' : 'text-white hover:bg-white/15'
                      }`}
                      title="Retouch"
                    >
                      <ScanFace className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLiveLighting((l) => !l);
                        onToast(!liveLighting ? 'Lighting Boost On' : 'Lighting Boost Off');
                      }}
                      className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer ${
                        liveLighting ? 'bg-amber-400 text-black' : 'text-white hover:bg-white/15'
                      }`}
                      title="Lighting"
                    >
                      <Sun className="w-4 h-4" />
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setLiveToolbarExpanded((ex) => !ex)}
                  className="px-1.5 py-1 rounded-full flex flex-col items-center text-[10px] font-semibold text-white hover:bg-white/15 cursor-pointer"
                  title={liveToolbarExpanded ? 'Close tools' : 'Open more tools'}
                >
                  {liveToolbarExpanded ? (
                    <>
                      <ChevronUp className="w-4 h-4" />
                      <span>Close</span>
                    </>
                  ) : (
                    <>
                      <span>Open</span>
                      <ChevronDown className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>

              {/* Bottom Live Card: Filter Controls Overlay + Title + Visibility + Go live */}
              <div className="absolute bottom-3 inset-x-3 z-20 space-y-3">
                {liveFiltersOpen && (
                  <CameraFilterControls
                    presetId={liveEffectId}
                    intensity={liveFilterIntensity}
                    onSelectPreset={setLiveEffectId}
                    onChangeIntensity={setLiveFilterIntensity}
                    onClose={() => setLiveFiltersOpen(false)}
                  />
                )}
                {error && (
                  <div className="px-3.5 py-2 rounded-xl bg-red-500/20 border border-red-500/40 text-xs text-red-200">
                    {error}
                  </div>
                )}
                <div className="flex items-center justify-between gap-3 bg-black/55 backdrop-blur-md rounded-2xl p-3 border border-white/10">
                  <div className="flex items-center gap-3 min-w-0">
                    <MediaImage
                      src={currentUser?.avatarUrl}
                      alt={currentUser?.name || 'Creator'}
                      fallbackType="avatar"
                      className="w-10 h-10 rounded-full object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white truncate">
                        {liveTitle || `${currentUser?.name || 'Creator'} is live!`}
                      </p>
                      <p className="text-xs text-neutral-300 truncate">
                        {liveVisibility === 'published'
                          ? 'Public'
                          : liveVisibility === 'unlisted'
                            ? 'Unlisted'
                            : 'Private'}{' '}
                        · {liveMadeForKids ? 'Made for kids' : 'Not made for kids'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLiveStep('details')}
                    className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white shrink-0 cursor-pointer"
                    aria-label="Edit live details"
                    title="Edit live title & settings"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleStartLive}
                  disabled={submitting}
                  className="w-full py-3.5 rounded-full bg-white hover:bg-neutral-200 disabled:opacity-60 text-black text-sm font-bold cursor-pointer shadow-xl"
                >
                  {submitting ? 'Starting Live...' : 'Go live'}
                </button>
              </div>
            </div>

            {modeSwitcher}
          </div>
        )}

        {/* ================================================================
            VIEW 3: LIVE DETAILS FORM (Matches Screenshots 171323 & 171325)
           ================================================================ */}
        {tab === 'live' && liveStep === 'details' && (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setLiveStep('preview')}
                  className="p-1.5 rounded-full hover:bg-white/10 text-white cursor-pointer"
                  aria-label="Back to live camera"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <h2 className="text-lg font-bold text-white">Live</h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  stopCameraTracks();
                  onClose();
                }}
                className="p-2 rounded-full hover:bg-white/10 text-neutral-300 hover:text-white cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-white/10">
              {error && (
                <div className="m-4 px-3.5 py-2.5 rounded-xl bg-red-500/15 border border-red-500/30 text-xs text-red-300">
                  {error}
                </div>
              )}

              {/* Cover Thumbnail Banner */}
              <div className="relative h-44 bg-[#2c221d] flex items-center justify-center overflow-hidden">
                {liveThumbUrl ? (
                  <img src={liveThumbUrl} alt="Live cover" className="w-full h-full object-cover" />
                ) : (
                  <MediaImage
                    src={currentUser?.avatarUrl}
                    alt={currentUser?.name || 'Channel'}
                    fallbackType="avatar"
                    className="w-20 h-20 rounded-full object-cover border-2 border-white/25"
                  />
                )}
                <label className="absolute top-3 left-3 w-9 h-9 rounded-full bg-black/65 hover:bg-black/85 border border-white/20 flex items-center justify-center text-white cursor-pointer">
                  <Pencil className="w-4 h-4" />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) void handleImageUpload(f, setLiveThumbUrl);
                    }}
                    className="sr-only"
                  />
                </label>
              </div>

              {/* Channel Info */}
              <div className="px-4 py-3 flex items-center gap-3">
                <MediaImage
                  src={currentUser?.avatarUrl}
                  alt={currentUser?.name || 'Creator'}
                  fallbackType="avatar"
                  className="w-10 h-10 rounded-full object-cover shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white truncate">
                    {currentUser?.name || 'Creator'}
                  </div>
                  <div className="text-xs text-neutral-400 truncate">
                    @{(currentUser?.handle || 'creator').replace(/@+/g, '')}
                  </div>
                </div>
              </div>

              {/* Title (required) */}
              <div className="px-4 py-3">
                <label className="block text-[11px] font-medium text-neutral-400 mb-1">
                  Title (required)
                </label>
                <input
                  type="text"
                  value={liveTitle}
                  onChange={(e) => setLiveTitle(e.target.value)}
                  placeholder="Enter live stream title"
                  className="w-full bg-transparent text-base font-medium text-white outline-none placeholder:text-neutral-500"
                />
              </div>

              {/* Visibility */}
              <div>
                <button
                  type="button"
                  onClick={() => setLiveExpandedRow((r) => (r === 'vis' ? null : 'vis'))}
                  className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-white/5 cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 text-left">
                    <Globe className="w-5 h-5 text-neutral-300 shrink-0" />
                    <div>
                      <div className="text-[11px] text-neutral-400">Visibility</div>
                      <div className="text-sm font-medium text-white">
                        {liveVisibility === 'published'
                          ? 'Public'
                          : liveVisibility === 'unlisted'
                            ? 'Unlisted'
                            : 'Private'}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-neutral-400" />
                </button>
                {liveExpandedRow === 'vis' && (
                  <div className="px-4 pb-3 flex gap-2">
                    {[
                      { id: 'published', label: 'Public' },
                      { id: 'unlisted', label: 'Unlisted' },
                      { id: 'private', label: 'Private' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setLiveVisibility(opt.id as typeof liveVisibility);
                          setLiveExpandedRow(null);
                        }}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                          liveVisibility === opt.id
                            ? 'bg-white text-black'
                            : 'bg-[#272727] text-neutral-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Audience */}
              <div>
                <button
                  type="button"
                  onClick={() => setLiveExpandedRow((r) => (r === 'aud' ? null : 'aud'))}
                  className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-white/5 cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 text-left">
                    <Users className="w-5 h-5 text-neutral-300 shrink-0" />
                    <div>
                      <div className="text-[11px] text-neutral-400">Audience (required)</div>
                      <div className="text-sm font-medium text-white">
                        {liveMadeForKids ? "Yes, it's made for kids" : "No, it's not made for kids"}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-neutral-400" />
                </button>
                {liveExpandedRow === 'aud' && (
                  <div className="px-4 pb-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setLiveMadeForKids(false);
                        setLiveExpandedRow(null);
                      }}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                        !liveMadeForKids ? 'bg-white text-black' : 'bg-[#272727] text-neutral-200'
                      }`}
                    >
                      Not made for kids
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLiveMadeForKids(true);
                        setLiveExpandedRow(null);
                      }}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                        liveMadeForKids ? 'bg-white text-black' : 'bg-[#272727] text-neutral-200'
                      }`}
                    >
                      Made for kids
                    </button>
                  </div>
                )}
              </div>

              {/* Invite guests (Go Live Together toggle) */}
              <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <Users className="w-5 h-5 text-neutral-300 shrink-0" />
                  <div>
                    <div className="text-[11px] text-neutral-400">Invite guests</div>
                    <div className="text-sm font-medium text-white">Go Live Together</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setLiveInviteGuests((v) => !v)}
                  className={`w-11 h-6 rounded-full relative transition-colors cursor-pointer ${
                    liveInviteGuests ? 'bg-red-600' : 'bg-[#383838]'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all ${
                      liveInviteGuests ? 'left-5' : 'left-0.5'
                    }`}
                  />
                </button>
              </div>

              {/* React live */}
              <button
                type="button"
                onClick={() =>
                  setLiveReactMode((m) =>
                    m === 'Allow eligible channels' ? 'Off' : 'Allow eligible channels'
                  )
                }
                className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-white/5 cursor-pointer"
              >
                <div className="flex items-center gap-3.5 text-left">
                  <Radio className="w-5 h-5 text-neutral-300 shrink-0" />
                  <div>
                    <div className="text-[11px] text-neutral-400">React live</div>
                    <div className="text-sm font-medium text-white">{liveReactMode}</div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-neutral-400" />
              </button>

              {/* Add description */}
              <div>
                <button
                  type="button"
                  onClick={() => setLiveExpandedRow((r) => (r === 'desc' ? null : 'desc'))}
                  className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-white/5 cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 text-left">
                    <FileText className="w-5 h-5 text-neutral-300 shrink-0" />
                    <div className="text-sm font-medium text-white">
                      {liveDesc.trim() ? liveDesc : 'Add description'}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-neutral-400" />
                </button>
                {liveExpandedRow === 'desc' && (
                  <div className="px-4 pb-3">
                    <textarea
                      rows={3}
                      value={liveDesc}
                      onChange={(e) => setLiveDesc(e.target.value)}
                      placeholder="Tell viewers what your stream covers..."
                      className="w-full px-3 py-2 rounded-xl bg-[#181818] border border-white/15 text-sm text-white outline-none resize-none"
                    />
                  </div>
                )}
              </div>

              {/* Location */}
              <div>
                <button
                  type="button"
                  onClick={() => setLiveExpandedRow((r) => (r === 'loc' ? null : 'loc'))}
                  className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-white/5 cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 text-left">
                    <MapPin className="w-5 h-5 text-neutral-300 shrink-0" />
                    <div>
                      <div className="text-sm font-medium text-white">Location</div>
                      {liveLocation && (
                        <div className="text-xs text-neutral-400">{liveLocation}</div>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-neutral-400" />
                </button>
                {liveExpandedRow === 'loc' && (
                  <div className="px-4 pb-3">
                    <input
                      type="text"
                      value={liveLocation}
                      onChange={(e) => setLiveLocation(e.target.value)}
                      placeholder="City, Country"
                      className="w-full px-3 py-2 rounded-xl bg-[#181818] border border-white/15 text-sm text-white outline-none"
                    />
                  </div>
                )}
              </div>

              {/* Screencast */}
              <div className="px-4 py-3.5 flex items-center justify-between">
                <div className="flex items-center gap-3.5">
                  <Monitor className="w-5 h-5 text-neutral-300 shrink-0" />
                  <span className="text-sm font-medium text-white">Screencast</span>
                </div>
                <button
                  type="button"
                  onClick={() => setLiveScreencast((s) => !s)}
                  className={`w-11 h-6 rounded-full relative transition-colors cursor-pointer ${
                    liveScreencast ? 'bg-red-600' : 'bg-[#383838]'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all ${
                      liveScreencast ? 'left-5' : 'left-0.5'
                    }`}
                  />
                </button>
              </div>

              {/* Schedule for later */}
              <div className="px-4 py-3.5 flex items-center justify-between">
                <div className="flex items-center gap-3.5">
                  <Clock className="w-5 h-5 text-neutral-300 shrink-0" />
                  <span className="text-sm font-medium text-white">Schedule for later</span>
                </div>
                <button
                  type="button"
                  onClick={() => setLiveScheduled((s) => !s)}
                  className={`w-11 h-6 rounded-full relative transition-colors cursor-pointer ${
                    liveScheduled ? 'bg-red-600' : 'bg-[#383838]'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all ${
                      liveScheduled ? 'left-5' : 'left-0.5'
                    }`}
                  />
                </button>
              </div>

              {/* Advanced settings (Category) */}
              <div>
                <button
                  type="button"
                  onClick={() => setLiveExpandedRow((r) => (r === 'adv' ? null : 'adv'))}
                  className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-white/5 cursor-pointer"
                >
                  <div className="flex items-center gap-3.5">
                    <Layers className="w-5 h-5 text-neutral-300 shrink-0" />
                    <span className="text-sm font-medium text-white">
                      Advanced settings · {liveCategory}
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-neutral-400" />
                </button>
                {liveExpandedRow === 'adv' && (
                  <div className="px-4 pb-4 space-y-2">
                    <label className="block text-xs text-neutral-400">Stream Category</label>
                    <select
                      value={liveCategory}
                      onChange={(e) => setLiveCategory(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#181818] border border-white/15 text-sm text-white outline-none"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 border-t border-white/10 bg-[#0f0f0f] shrink-0">
              <button
                type="button"
                onClick={handleStartLive}
                disabled={submitting}
                className="w-full py-3 rounded-full bg-white hover:bg-neutral-200 disabled:opacity-60 text-black text-sm font-bold cursor-pointer"
              >
                {submitting ? 'Starting Live...' : 'Go live'}
              </button>
            </div>
          </div>
        )}

        {/* ================================================================
            VIEW 4: VIDEO / PC-SHORT FILE PICKER (Before Add Details)
           ================================================================ */}
        {((tab === 'video' && videoStep === 'picker') ||
          (tab === 'short' && shortStep === 'picker')) && (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                {tab === 'short' ? (
                  <Film className="w-5 h-5 text-red-500" />
                ) : (
                  <Video className="w-5 h-5 text-red-500" />
                )}
                <h2 className="text-base font-bold text-white">
                  {tab === 'short' ? 'Upload Short' : 'Upload Video'}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-full hover:bg-white/10 text-neutral-300 hover:text-white cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 flex flex-col items-center justify-center gap-5">
              {error && (
                <div className="w-full max-w-md px-3.5 py-2.5 rounded-xl bg-red-500/15 border border-red-500/30 text-xs text-red-300">
                  {error}
                </div>
              )}

              <label
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const dropped = e.dataTransfer.files?.[0];
                  if (dropped) void uploadPickedVideoFile(dropped, tab === 'short' ? 'short' : 'video', 'gallery');
                }}
                className="w-full max-w-md border-2 border-dashed border-white/20 hover:border-red-500 rounded-2xl p-8 flex flex-col items-center justify-center gap-3 bg-[#181818] cursor-pointer transition-colors text-center"
              >
                <input
                  type="file"
                  accept="video/*,.mp4,.mov,.webm,.mkv,.avi,.m4v,.3gp,.hevc,.mpeg,.mpg,.ts,.mts,.m2ts"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) void uploadPickedVideoFile(f, tab === 'short' ? 'short' : 'video', 'gallery');
                  }}
                  className="sr-only"
                />
                <span className="w-16 h-16 rounded-full bg-red-600/20 border border-red-500/40 flex items-center justify-center text-red-400">
                  <Upload className="w-7 h-7" />
                </span>
                <span className="text-base font-bold text-white">
                  {isDesktopMode
                    ? `Drag and drop ${tab === 'short' ? 'Short' : 'video'} files to upload`
                    : 'Choose Video from Gallery'}
                </span>
                <span className="text-xs text-neutral-400">
                  Normal or HD videos supported · Auto-converts normal to HD
                </span>
                <span className="mt-1 px-6 py-2.5 rounded-full bg-white text-black text-xs font-bold">
                  {isDesktopMode ? 'Select files' : 'Select Video File'}
                </span>
              </label>

              {tab === 'short' && (
                <button
                  type="button"
                  onClick={() => setShortStep('camera')}
                  className="px-5 py-2 rounded-full bg-[#272727] hover:bg-[#383838] text-xs font-semibold text-white cursor-pointer"
                >
                  Open Camera Studio instead
                </button>
              )}

              {videoUrl && (
                <button
                  type="button"
                  onClick={() =>
                    tab === 'short' ? setShortStep('details') : setVideoStep('details')
                  }
                  className="px-5 py-2 rounded-full bg-[#272727] hover:bg-[#383838] text-xs font-semibold text-white cursor-pointer"
                >
                  Continue to Add details →
                </button>
              )}
            </div>

            {modeSwitcher}
          </div>
        )}

        {/* ================================================================
            VIEW 5: ADD DETAILS (Matches Screenshots 171128, 171136, 171207, 171223)
           ================================================================ */}
        {isAddDetailsScreen && (
          <div className="flex-1 flex flex-col min-h-0">
            {/* Header: Back | Add details | Three-dot menu (SURATION) */}
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (tab === 'video') setVideoStep('picker');
                    else setShortStep(mediaSourceKind === 'camera' ? 'camera' : isDesktopMode ? 'picker' : 'camera');
                  }}
                  className="p-1.5 rounded-full hover:bg-white/10 text-white cursor-pointer"
                  aria-label="Back"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <h2 className="text-lg font-bold text-white">Add details</h2>
              </div>

              <div className="flex items-center gap-1.5 relative">
                {uploadPhase === 'uploading' && uploadProgress !== null && (
                  <span className="px-2.5 py-1 rounded-full bg-red-600/20 text-red-300 text-[11px] font-semibold tabular-nums">
                    {uploadProgress}%
                  </span>
                )}
                {uploadPhase === 'converting' && (
                  <span className="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 text-[11px] font-semibold flex items-center gap-1">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>HD</span>
                  </span>
                )}
                {uploadPhase === 'ready' && (
                  <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>{qualityStatus || 'HD'}</span>
                  </span>
                )}

                <div ref={moreMenuRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setMoreMenuOpen((o) => !o)}
                    className="p-2 rounded-full text-neutral-300 hover:text-white hover:bg-white/10 cursor-pointer"
                    aria-label="More upload options"
                  >
                    <MoreVertical className="w-5 h-5" />
                  </button>
                  {moreMenuOpen && (
                    <div className="absolute right-0 mt-1.5 w-60 rounded-xl bg-[#222222] border border-white/15 shadow-2xl p-3 z-50 space-y-2">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                        Options
                      </div>
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-white">
                          SURATION
                        </label>
                        <input
                          type="text"
                          value={duration}
                          onChange={(e) => setDuration(e.target.value)}
                          placeholder={tab === 'short' ? '0:15' : '01:00'}
                          className="w-full px-3 py-1.5 rounded-lg bg-[#121212] border border-white/15 text-xs text-white outline-none focus:border-red-500"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  className="p-2 rounded-full hover:bg-white/10 text-neutral-300 hover:text-white cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Scrollable Add Details Body */}
            <div ref={scrollContainerRef} className="flex-1 overflow-y-auto divide-y divide-white/10">
              {error && (
                <div className="m-4 px-3.5 py-2.5 rounded-xl bg-red-500/15 border border-red-500/30 text-xs text-red-300">
                  {error}
                </div>
              )}

              {/* Upload Progress Strip */}
              {(uploadPhase === 'uploading' || uploadPhase === 'converting') && (
                <div className="px-4 py-2 bg-[#161616] flex items-center gap-3">
                  <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        uploadPhase === 'converting' ? 'bg-amber-400 animate-pulse' : 'bg-red-600'
                      }`}
                      style={{ width: `${uploadProgress ?? 100}%` }}
                    />
                  </div>
                  <span className="text-[11px] text-neutral-300 font-medium shrink-0">
                    {uploadPhase === 'converting'
                      ? 'Converting to HD...'
                      : `Uploading ${uploadProgress ?? 0}%`}
                  </span>
                </div>
              )}

              {/* Top Media Preview + Title */}
              {tab === 'video' ? (
                <div>
                  <div className="relative aspect-video max-h-64 w-full bg-black overflow-hidden">
                    {thumbnailUrl && customThumbSetRef.current ? (
                      <img
                        src={thumbnailUrl}
                        alt="Video thumbnail"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <video
                        key={videoUrl || localPreviewUrl}
                        src={videoUrl || localPreviewUrl}
                        poster={thumbnailUrl || undefined}
                        controls
                        playsInline
                        className="w-full h-full object-contain bg-black"
                      />
                    )}
                    <label
                      title="Change thumbnail"
                      className="absolute top-3 left-3 w-9 h-9 rounded-full bg-black/65 hover:bg-black/85 border border-white/25 flex items-center justify-center text-white cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          if (f) {
                            customThumbSetRef.current = true;
                            void handleImageUpload(f, setThumbnailUrl);
                          }
                        }}
                        className="sr-only"
                      />
                    </label>
                  </div>

                  {/* Channel Row */}
                  <div className="px-4 py-3 flex items-center gap-3 border-t border-white/10">
                    <MediaImage
                      src={currentUser?.avatarUrl}
                      alt={currentUser?.name || 'Creator'}
                      fallbackType="avatar"
                      className="w-10 h-10 rounded-full object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">
                        {currentUser?.name || 'Creator'}
                      </div>
                      <div className="text-xs text-neutral-400 truncate">
                        @{(currentUser?.handle || 'creator').replace(/@+/g, '')}
                      </div>
                    </div>
                  </div>

                  {/* Create a title */}
                  <div className="px-4 py-3.5 border-t border-white/10">
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Create a title (type @ to mention a channel)"
                      className="w-full bg-transparent text-base text-white placeholder:text-neutral-500 outline-none"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  {/* Short Side-by-Side Thumbnail + Caption your Short */}
                  <div className="px-4 py-4 flex items-start gap-3.5">
                    <div className="relative w-24 aspect-[9/14] rounded-xl overflow-hidden bg-black border border-white/15 shrink-0">
                      {thumbnailUrl ? (
                        <img
                          src={thumbnailUrl}
                          alt="Short preview"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <video
                          key={videoUrl || localPreviewUrl}
                          src={videoUrl || localPreviewUrl}
                          muted
                          playsInline
                          className="w-full h-full object-cover"
                        />
                      )}
                      <label
                        title="Change Short thumbnail"
                        className="absolute top-1.5 left-1.5 w-7 h-7 rounded-full bg-black/70 border border-white/25 flex items-center justify-center text-white cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (f) {
                              customThumbSetRef.current = true;
                              void handleImageUpload(f, setThumbnailUrl);
                            }
                          }}
                          className="sr-only"
                        />
                      </label>
                      {duration && (
                        <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-bold text-white tabular-nums">
                          {duration}
                        </span>
                      )}
                    </div>
                    <textarea
                      rows={3}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Caption your Short"
                      className="flex-1 bg-transparent text-base text-white placeholder:text-neutral-500 outline-none resize-none pt-1"
                    />
                  </div>

                  {/* Channel Row */}
                  <div className="px-4 py-3 flex items-center justify-between gap-3 border-t border-white/10">
                    <div className="flex items-center gap-3 min-w-0">
                      <MediaImage
                        src={currentUser?.avatarUrl}
                        alt={currentUser?.name || 'Creator'}
                        fallbackType="avatar"
                        className="w-10 h-10 rounded-full object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white truncate">
                          {currentUser?.name || 'Creator'}
                        </div>
                        <div className="text-xs text-neutral-400 truncate">
                          @{(currentUser?.handle || 'creator').replace(/@+/g, '')}
                        </div>
                      </div>
                    </div>
                    {mediaSourceKind === 'camera' && (
                      <span className="text-[11px] font-medium text-emerald-300 shrink-0">
                        Camera ready
                      </span>
                    )}
                  </div>

                  {/* Sound Attachment Row (Add / Change / Remove Sound) */}
                  <div className="px-4 py-3 flex items-center justify-between gap-3 border-t border-white/10">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <Music2 className="w-5 h-5 text-neutral-300 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[11px] text-neutral-400">Sound</div>
                        <div className="text-sm font-medium text-white truncate">
                          {selectedAudioTrack
                            ? `${selectedAudioTrack.title} · ${selectedAudioTrack.artist}`
                            : ORIGINAL_AUDIO_LABEL}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setSoundSheetOpen(true)}
                        className="min-h-[36px] px-3 rounded-lg bg-[#272727] hover:bg-[#383838] text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                      >
                        {selectedAudioTrack ? 'Change' : 'Add sound'}
                      </button>
                      {selectedAudioTrack && (
                        <button
                          type="button"
                          onClick={() => {
                            audioPlayer.stopAudio();
                            setSelectedAudioTrack(null);
                            onToast('Sound removed');
                          }}
                          className="min-h-[36px] px-2.5 rounded-lg bg-white/10 hover:bg-red-500/20 text-xs font-semibold text-neutral-200 hover:text-red-300 whitespace-nowrap cursor-pointer"
                          aria-label="Remove attached song"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Settings List (Exact rows from Screenshots 171128, 171136, 171207, 171223) */}
              <div>
                <button
                  type="button"
                  onClick={() => setExpandedRow((r) => (r === 'vis' ? null : 'vis'))}
                  className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-white/5 cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 text-left">
                    <Globe className="w-5 h-5 text-neutral-300 shrink-0" />
                    <div>
                      <div className="text-[11px] text-neutral-400">Visibility</div>
                      <div className="text-sm font-medium text-white">
                        {visibility === 'published'
                          ? 'Public'
                          : visibility === 'unlisted'
                            ? 'Unlisted'
                            : 'Private'}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-neutral-400" />
                </button>
                {expandedRow === 'vis' && (
                  <div className="px-4 pb-3 flex gap-2">
                    {[
                      { id: 'published', label: 'Public' },
                      { id: 'unlisted', label: 'Unlisted' },
                      { id: 'private', label: 'Private' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setVisibility(opt.id as typeof visibility);
                          setExpandedRow(null);
                        }}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                          visibility === opt.id ? 'bg-white text-black' : 'bg-[#272727] text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setExpandedRow((r) => (r === 'aud' ? null : 'aud'))}
                  className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-white/5 cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 text-left">
                    <Users className="w-5 h-5 text-neutral-300 shrink-0" />
                    <div>
                      <div className="text-[11px] text-neutral-400">Audience</div>
                      <div className="text-sm font-medium text-white">
                        {madeForKids ? "Yes, it's made for kids" : "No, it's not made for kids"}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-neutral-400" />
                </button>
                {expandedRow === 'aud' && (
                  <div className="px-4 pb-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setMadeForKids(false);
                        setExpandedRow(null);
                      }}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                        !madeForKids ? 'bg-white text-black' : 'bg-[#272727] text-white'
                      }`}
                    >
                      Not made for kids
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMadeForKids(true);
                        setExpandedRow(null);
                      }}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                        madeForKids ? 'bg-white text-black' : 'bg-[#272727] text-white'
                      }`}
                    >
                      Made for kids
                    </button>
                  </div>
                )}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setExpandedRow((r) => (r === 'desc' ? null : 'desc'))}
                  className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-white/5 cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 text-left min-w-0">
                    <FileText className="w-5 h-5 text-neutral-300 shrink-0" />
                    <span className="text-sm font-medium text-white truncate">
                      {description.trim() || 'Add description'}
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                </button>
                {expandedRow === 'desc' && (
                  <div className="px-4 pb-3">
                    <textarea
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Describe your video for viewers and search..."
                      className="w-full px-3 py-2 rounded-xl bg-[#181818] border border-white/15 text-sm text-white outline-none resize-none"
                    />
                  </div>
                )}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setExpandedRow((r) => (r === 'loc' ? null : 'loc'))}
                  className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-white/5 cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 text-left">
                    <MapPin className="w-5 h-5 text-neutral-300 shrink-0" />
                    <div>
                      <div className="text-sm font-medium text-white">Location</div>
                      {locationText && (
                        <div className="text-xs text-neutral-400">{locationText}</div>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-neutral-400" />
                </button>
                {expandedRow === 'loc' && (
                  <div className="px-4 pb-3">
                    <input
                      type="text"
                      value={locationText}
                      onChange={(e) => setLocationText(e.target.value)}
                      placeholder="Enter location"
                      className="w-full px-3 py-2 rounded-xl bg-[#181818] border border-white/15 text-sm text-white outline-none"
                    />
                  </div>
                )}
              </div>

              {tab === 'short' && (
                <div>
                  <button
                    type="button"
                    onClick={() => setExpandedRow((r) => (r === 'rel' ? null : 'rel'))}
                    className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-white/5 cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5 text-left">
                      <Film className="w-5 h-5 text-neutral-300 shrink-0" />
                      <div>
                        <div className="text-sm font-medium text-white">Related video</div>
                        {relatedVideoId && (
                          <div className="text-xs text-neutral-400">
                            {myVideos.find((v) => v.id === relatedVideoId)?.title || 'Selected'}
                          </div>
                        )}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-400" />
                  </button>
                  {expandedRow === 'rel' && (
                    <div className="px-4 pb-3">
                      <select
                        value={relatedVideoId}
                        onChange={(e) => setRelatedVideoId(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-[#181818] border border-white/15 text-sm text-white outline-none"
                      >
                        <option value="">None</option>
                        {myVideos.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}

              <div>
                <button
                  type="button"
                  onClick={() => setExpandedRow((r) => (r === 'pl' ? null : 'pl'))}
                  className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-white/5 cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 text-left">
                    <ListPlus className="w-5 h-5 text-neutral-300 shrink-0" />
                    <div>
                      <div className="text-sm font-medium text-white">Add to playlists</div>
                      {playlistName && (
                        <div className="text-xs text-neutral-400">{playlistName}</div>
                      )}
                    </div>
                  </div>
                  <Plus className="w-5 h-5 text-neutral-300" />
                </button>
                {expandedRow === 'pl' && (
                  <div className="px-4 pb-3">
                    <input
                      type="text"
                      value={playlistName}
                      onChange={(e) => setPlaylistName(e.target.value)}
                      placeholder="Playlist name (e.g. Favorites, 2026 Mix)"
                      className="w-full px-3 py-2 rounded-xl bg-[#181818] border border-white/15 text-sm text-white outline-none"
                    />
                  </div>
                )}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setPaidPromotion((p) => !p)}
                  className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-white/5 cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 text-left">
                    <ShieldAlert className="w-5 h-5 text-neutral-300 shrink-0" />
                    <div>
                      <div className="text-sm font-medium text-white">Paid promotion & brands</div>
                      <div className="text-xs text-neutral-400">
                        {paidPromotion ? 'Includes paid promotion' : 'No paid promotion'}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-neutral-400" />
                </button>
              </div>

              {showMoreDetails && (
                <>
                  <div>
                    <button
                      type="button"
                      onClick={() => setExpandedRow((r) => (r === 'comm' ? null : 'comm'))}
                      className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-white/5 cursor-pointer"
                    >
                      <div className="flex items-center gap-3.5 text-left">
                        <MessageSquare className="w-5 h-5 text-neutral-300 shrink-0" />
                        <div>
                          <div className="text-[11px] text-neutral-400">Community</div>
                          <div className="text-sm font-medium text-white">
                            Collaborations, Comments, Remixing{tab === 'video' ? ', React live' : ''}
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-neutral-400" />
                    </button>
                    {expandedRow === 'comm' && (
                      <div className="px-4 pb-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setAllowComments((c) => !c)}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                            allowComments ? 'bg-white text-black' : 'bg-[#272727] text-neutral-300'
                          }`}
                        >
                          Comments: {allowComments ? 'On' : 'Off'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setAllowRemixing((r) => !r)}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                            allowRemixing ? 'bg-white text-black' : 'bg-[#272727] text-neutral-300'
                          }`}
                        >
                          Remixing: {allowRemixing ? 'Allow' : 'Off'}
                        </button>
                      </div>
                    )}
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={() => setExpandedRow((r) => (r === 'attr' ? null : 'attr'))}
                      className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-white/5 cursor-pointer"
                    >
                      <div className="flex items-center gap-3.5 text-left">
                        <Tag className="w-5 h-5 text-neutral-300 shrink-0" />
                        <div>
                          <div className="text-[11px] text-neutral-400">Attributes</div>
                          <div className="text-sm font-medium text-white">
                            AI use, Tags · {category}
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-neutral-400" />
                    </button>
                    {expandedRow === 'attr' && (
                      <div className="px-4 pb-4 space-y-2.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <select
                            value={category}
                            onChange={(e) => setCategory(e.target.value)}
                            className="px-3 py-2 rounded-xl bg-[#181818] border border-white/15 text-sm text-white outline-none"
                          >
                            {CATEGORIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={tags}
                            onChange={(e) => setTags(e.target.value)}
                            placeholder="Tags (comma separated)"
                            className="px-3 py-2 rounded-xl bg-[#181818] border border-white/15 text-sm text-white outline-none"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => setAiContentLabel((a) => !a)}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                            aiContentLabel ? 'bg-white text-black' : 'bg-[#272727] text-neutral-300'
                          }`}
                        >
                          Altered / AI content: {aiContentLabel ? 'Yes' : 'No'}
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* Show more / Show less pill */}
              <div className="px-4 py-3 border-none">
                <button
                  type="button"
                  onClick={() => setShowMoreDetails((s) => !s)}
                  className="w-full py-2.5 rounded-full bg-[#222222] hover:bg-[#2c2c2c] text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>{showMoreDetails ? 'Show less' : 'Show more'}</span>
                  {showMoreDetails ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Bottom Sticky Action Bar */}
            <div className="p-4 border-t border-white/10 bg-[#0f0f0f] shrink-0">
              {tab === 'short' ? (
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleClickPublish('private')}
                    disabled={submitting}
                    className="py-3 rounded-full bg-[#272727] hover:bg-[#383838] disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
                  >
                    Save draft
                  </button>
                  <button
                    type="button"
                    onClick={() => handleClickPublish('published')}
                    disabled={submitting}
                    className="py-3 rounded-full bg-white hover:bg-neutral-200 disabled:opacity-60 text-black text-sm font-bold cursor-pointer"
                  >
                    {submitting
                      ? 'Uploading...'
                      : pendingPublishVis
                        ? 'Processing HD...'
                        : 'Upload Short'}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => handleClickPublish('published')}
                  disabled={submitting}
                  className="w-full py-3 rounded-full bg-white hover:bg-neutral-200 disabled:opacity-60 text-black text-sm font-bold cursor-pointer"
                >
                  {submitting
                    ? 'Uploading...'
                    : pendingPublishVis
                      ? 'Processing HD...'
                      : 'Upload'}
                </button>
              )}
            </div>
          </div>
        )}

        {/* ================================================================
            VIEW 6: CREATE COMMUNITY POST
           ================================================================ */}
        {tab === 'post' && (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <SquarePen className="w-5 h-5 text-sky-400" />
                <h2 className="text-base font-bold text-white">Create Post</h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-full hover:bg-white/10 text-neutral-300 hover:text-white cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePost} className="flex-1 overflow-y-auto p-5 space-y-4">
              {error && (
                <div className="px-3.5 py-2.5 rounded-xl bg-red-500/15 border border-red-500/30 text-xs text-red-300">
                  {error}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'text', label: 'Text Update' },
                  { id: 'image', label: 'Image Post' },
                  { id: 'poll', label: 'Poll' },
                  { id: 'quiz', label: 'Quiz' },
                  { id: 'video', label: 'Share Video' },
                ].map((pt) => (
                  <button
                    key={pt.id}
                    type="button"
                    onClick={() => setPostType(pt.id as PostItem['postType'])}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      postType === pt.id
                        ? 'bg-sky-500 text-black'
                        : 'bg-[#272727] text-neutral-300 hover:bg-[#383838]'
                    }`}
                  >
                    {pt.label}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1">
                  Post Content
                </label>
                <textarea
                  rows={4}
                  value={postContent}
                  onChange={(e) => setPostContent(e.target.value)}
                  placeholder="Share an update, ask your community a question, or announce a release..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#181818] border border-white/10 text-sm text-white outline-none focus:border-sky-500 resize-none"
                />
              </div>

              {postType === 'image' && (
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-neutral-300">
                    Attach Image
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={postImageUrl}
                      onChange={(e) => setPostImageUrl(e.target.value)}
                      placeholder="Image URL or upload file"
                      className="flex-1 px-3 py-2 rounded-xl bg-[#181818] border border-white/10 text-sm text-white outline-none"
                    />
                    <label className="px-3.5 py-2 rounded-xl bg-[#272727] hover:bg-[#383838] text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer shrink-0">
                      <ImageIcon className="w-4 h-4" />
                      <span>Upload</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          if (f) void handleImageUpload(f, setPostImageUrl);
                        }}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>
              )}

              {(postType === 'poll' || postType === 'quiz') && (
                <div className="space-y-2.5">
                  <label className="block text-xs font-medium text-neutral-300">
                    Options {postType === 'quiz' ? '(select the correct answer)' : ''}
                  </label>
                  {pollOptions.map((opt, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      {postType === 'quiz' && (
                        <input
                          type="radio"
                          name="correctOption"
                          checked={correctOptionIdx === idx}
                          onChange={() => setCorrectOptionIdx(idx)}
                          className="accent-emerald-500 w-4 h-4 cursor-pointer"
                        />
                      )}
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) => {
                          const copy = [...pollOptions];
                          copy[idx] = e.target.value;
                          setPollOptions(copy);
                        }}
                        placeholder={`Option ${idx + 1}`}
                        className="flex-1 px-3 py-2 rounded-xl bg-[#181818] border border-white/10 text-sm text-white outline-none"
                      />
                      {pollOptions.length > 2 && (
                        <button
                          type="button"
                          onClick={() => setPollOptions(pollOptions.filter((_, i) => i !== idx))}
                          className="p-2 text-neutral-400 hover:text-red-400 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                  {pollOptions.length < 5 && (
                    <button
                      type="button"
                      onClick={() => setPollOptions([...pollOptions, ''])}
                      className="text-xs font-semibold text-sky-400 hover:text-sky-300 cursor-pointer"
                    >
                      + Add option
                    </button>
                  )}
                  {postType === 'quiz' && (
                    <input
                      type="text"
                      value={quizExplanation}
                      onChange={(e) => setQuizExplanation(e.target.value)}
                      placeholder="Optional explanation shown after voting"
                      className="w-full px-3 py-2 rounded-xl bg-[#181818] border border-white/10 text-sm text-white outline-none"
                    />
                  )}
                </div>
              )}

              {postType === 'video' && (
                <div>
                  <label className="block text-xs font-medium text-neutral-300 mb-1">
                    Link one of your published videos
                  </label>
                  <select
                    value={attachedVideoId}
                    onChange={(e) => setAttachedVideoId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#181818] border border-white/10 text-sm text-white outline-none"
                  >
                    <option value="">Select a video...</option>
                    {myVideos.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 rounded-full bg-white text-black hover:bg-neutral-200 text-sm font-bold cursor-pointer"
                >
                  {submitting ? 'Posting...' : 'Publish Post'}
                </button>
              </div>
            </form>

            {modeSwitcher}
          </div>
        )}

        {/* Shared Audio Picker & Preview Player Sheet (accessible from Short Camera & Add Details) */}
        <AudioTrackSheet
          open={soundSheetOpen}
          selectedTrack={selectedAudioTrack}
          player={audioPlayer}
          onSelectTrack={(track) => {
            setSelectedAudioTrack(track);
            onToast(track ? `Sound: ${track.title}` : ORIGINAL_AUDIO_LABEL);
          }}
          onClose={() => setSoundSheetOpen(false)}
        />
      </div>
    </div>
  );
}
