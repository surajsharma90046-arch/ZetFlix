import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import multer from 'multer';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import {
  store,
  UPLOADS_DIR,
  hashPassword,
  verifyPassword,
  defaultSettings,
  type UserRecord,
  type VideoRecord,
  type PostRecord,
  type LiveStreamRecord,
  type UserSettings,
} from './server/store.ts';
import { renderArtworkSvg } from './server/artwork.ts';
import { processUploadedVideo } from './server/videoProcessor.ts';

const PORT = 3000;
const app = express();
const httpServer = http.createServer(app);
httpServer.requestTimeout = 15 * 60 * 1000;
httpServer.headersTimeout = 65_000;

app.use(express.json({ limit: '15mb' }));

// Configure multer for real video, thumbnail, avatar, banner, and post image uploads
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase().replace(/[^a-z0-9.]/g, '') || '.bin';
    const id = crypto.randomBytes(8).toString('hex');
    cb(null, `${Date.now()}_${id}${ext}`);
  },
});

const VIDEO_EXTS = new Set([
  '.mp4',
  '.webm',
  '.mov',
  '.mkv',
  '.avi',
  '.m4v',
  '.3gp',
  '.flv',
  '.wmv',
  '.ogg',
  '.hevc',
  '.mpeg',
  '.mpg',
  '.ts',
  '.mts',
  '.m2ts',
]);
const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);

const upload = multer({
  storage,
  limits: { fileSize: 500 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const allowed =
      file.mimetype.startsWith('video/') ||
      file.mimetype.startsWith('image/') ||
      file.mimetype === 'application/octet-stream' ||
      VIDEO_EXTS.has(ext) ||
      IMAGE_EXTS.has(ext);
    if (allowed) {
      cb(null, true);
    } else {
      cb(new Error('Only video and image files are supported.'));
    }
  },
});

// Serve uploaded media with HTTP 206 Partial Content byte-range streaming
app.get('/uploads/:filename', (req, res) => {
  const safeName = path.basename(req.params.filename);
  let filePath = path.join(UPLOADS_DIR, safeName);
  if (!fs.existsSync(filePath) && safeName.endsWith('_prime.mp4')) {
    // Graceful fallback if Double-HD background encode is still finishing
    const base = safeName.slice(0, -'_prime.mp4'.length);
    const candidates = [
      path.join(UPLOADS_DIR, `${base}_hd.mp4`),
      path.join(UPLOADS_DIR, `${base}.mp4`),
      path.join(UPLOADS_DIR, `${base}.webm`),
    ];
    for (const c of candidates) {
      if (fs.existsSync(c)) {
        filePath = c;
        break;
      }
    }
  }
  if (!fs.existsSync(filePath)) {
    res.status(404).json({ error: 'File not found' });
    return;
  }

  const stat = fs.statSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const mimeMap: Record<string, string> = {
    '.mp4': 'video/mp4',
    '.m4v': 'video/mp4',
    '.webm': 'video/webm',
    '.mov': 'video/quicktime',
    '.mkv': 'video/x-matroska',
    '.3gp': 'video/3gpp',
    '.avi': 'video/x-msvideo',
    '.ogg': 'video/ogg',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
  };
  const contentType = mimeMap[ext] ?? 'application/octet-stream';
  const range = req.headers.range;

  if (range && contentType.startsWith('video/') && stat.size > 0) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const parsedEnd = parts[1]
      ? parseInt(parts[1], 10)
      : Math.min(start + 2 * 1024 * 1024 - 1, stat.size - 1);
    const end = Math.min(Number.isNaN(parsedEnd) ? stat.size - 1 : parsedEnd, stat.size - 1);
    if (Number.isNaN(start) || start < 0 || start >= stat.size || end < start) {
      res.status(416).set('Content-Range', `bytes */${stat.size}`).end();
      return;
    }
    const chunkSize = end - start + 1;
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${stat.size}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': contentType,
    });
    fs.createReadStream(filePath, { start, end }).pipe(res);
  } else {
    res.writeHead(200, {
      'Content-Length': stat.size,
      'Content-Type': contentType,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=86400',
    });
    fs.createReadStream(filePath).pipe(res);
  }
});

// Local SVG artwork endpoint
app.get('/api/artwork/:slug', (req, res) => {
  const svg = renderArtworkSvg(req.params.slug);
  res.setHeader('Content-Type', 'image/svg+xml');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.send(svg);
});

// Helper: Resolve authenticated user from Bearer token
function getAuthUser(req: express.Request): UserRecord | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;
  const session = store.db.sessions.find((s) => s.token === token);
  if (!session) return null;
  return store.db.users.find((u) => u.id === session.userId) ?? null;
}

function requireAuth(req: express.Request, res: express.Response): UserRecord | null {
  const user = getAuthUser(req);
  if (!user) {
    res.status(401).json({ error: 'Please sign in to perform this action.' });
    return null;
  }
  return user;
}

function enrichVideo(v: VideoRecord, currentUserId: string | null) {
  const channel = store.db.users.find((u) => u.id === v.channelId);
  const currentUser = currentUserId
    ? store.db.users.find((u) => u.id === currentUserId)
    : undefined;
  const commentsCount = store.db.comments.filter(
    (c) => c.targetType === 'video' && c.targetId === v.id
  ).length;
  const dislikedBy = v.dislikedBy ?? [];
  const savedVideoIds = currentUser?.settings?.savedVideoIds ?? [];
  return {
    ...v,
    channelName: channel?.name ?? 'Unknown Creator',
    channelHandle: channel?.handle ?? 'creator',
    channelAvatar: channel?.avatarUrl ?? '/api/artwork/avatar-om',
    channelSubscriberCount: store.getSubscriberCount(v.channelId),
    isSubscribed: store.isSubscribed(currentUserId, v.channelId),
    likesCount: v.likedBy.length,
    isLiked: currentUserId ? v.likedBy.includes(currentUserId) : false,
    dislikesCount: dislikedBy.length,
    isDisliked: currentUserId ? dislikedBy.includes(currentUserId) : false,
    isSaved: savedVideoIds.includes(v.id),
    commentsCount,
  };
}

function enrichPost(p: PostRecord, currentUserId: string | null) {
  const channel = store.db.users.find((u) => u.id === p.channelId);
  const commentsCount = store.db.comments.filter(
    (c) => c.targetType === 'post' && c.targetId === p.id
  ).length;
  const attachedVideo = p.attachedVideoId
    ? store.db.videos.find((v) => v.id === p.attachedVideoId && v.visibility === 'published')
    : undefined;

  let totalVotes = 0;
  let userVotedOptionId: string | null = null;
  const pollOptions = p.pollOptions?.map((opt) => {
    totalVotes += opt.voterIds.length;
    if (currentUserId && opt.voterIds.includes(currentUserId)) {
      userVotedOptionId = opt.id;
    }
    return {
      id: opt.id,
      text: opt.text,
      votes: opt.voterIds.length,
    };
  });

  return {
    id: p.id,
    channelId: p.channelId,
    postType: p.postType,
    content: p.content,
    imageUrl: p.imageUrl,
    attachedVideo: attachedVideo ? enrichVideo(attachedVideo, currentUserId) : undefined,
    pollOptions,
    totalVotes,
    userVotedOptionId,
    correctOptionId: p.correctOptionId,
    quizExplanation: p.quizExplanation,
    createdAt: p.createdAt,
    channelName: channel?.name ?? 'Creator',
    channelHandle: channel?.handle ?? 'creator',
    channelAvatar: channel?.avatarUrl ?? '/api/artwork/avatar-om',
    channelSubscriberCount: store.getSubscriberCount(p.channelId),
    isSubscribed: store.isSubscribed(currentUserId, p.channelId),
    likesCount: p.likedBy.length,
    isLiked: currentUserId ? p.likedBy.includes(currentUserId) : false,
    commentsCount,
  };
}

function enrichStream(s: LiveStreamRecord, currentUserId: string | null) {
  const channel = store.db.users.find((u) => u.id === s.channelId);
  return {
    ...s,
    channelName: channel?.name ?? 'Live Creator',
    channelHandle: channel?.handle ?? 'creator',
    channelAvatar: channel?.avatarUrl ?? '/api/artwork/avatar-om',
    channelSubscriberCount: store.getSubscriberCount(s.channelId),
    isSubscribed: store.isSubscribed(currentUserId, s.channelId),
    viewerCount: getStreamViewerCount(s.id),
  };
}

// ============================================================================
// WEBSOCKET SERVER FOR REAL-TIME LIVE STREAMING, CHAT & FEED BROADCASTS
// ============================================================================
const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

interface ClientMeta {
  ws: WebSocket;
  userId: string | null;
  streamId: string | null;
  role: 'broadcaster' | 'viewer' | null;
}

const clients = new Set<ClientMeta>();
const latestFrames = new Map<string, string>();

function getStreamViewerCount(streamId: string): number {
  let count = 0;
  for (const c of clients) {
    if (c.streamId === streamId) count++;
  }
  return count;
}

function broadcastGlobal(event: string, payload: unknown) {
  const message = JSON.stringify({ event, payload });
  for (const c of clients) {
    if (c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(message);
    }
  }
}

function broadcastToStream(streamId: string, event: string, payload: unknown, exclude?: ClientMeta) {
  const message = JSON.stringify({ event, payload });
  for (const c of clients) {
    if (c !== exclude && c.streamId === streamId && c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(message);
    }
  }
}

wss.on('connection', (ws) => {
  const meta: ClientMeta = { ws, userId: null, streamId: null, role: null };
  clients.add(meta);

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString()) as { event: string; payload?: Record<string, unknown> };
      const payload = msg.payload ?? {};

      if (msg.event === 'auth') {
        const token = typeof payload.token === 'string' ? payload.token : '';
        const session = store.db.sessions.find((s) => s.token === token);
        meta.userId = session?.userId ?? null;
        return;
      }

      if (msg.event === 'stream:join') {
        const prevStream = meta.streamId;
        const streamId = typeof payload.streamId === 'string' ? payload.streamId : null;
        const role = payload.role === 'broadcaster' ? 'broadcaster' : 'viewer';
        meta.streamId = streamId;
        meta.role = role;

        if (prevStream && prevStream !== streamId) {
          broadcastToStream(prevStream, 'stream:viewers', {
            streamId: prevStream,
            viewerCount: getStreamViewerCount(prevStream),
          });
        }
        if (streamId) {
          const count = getStreamViewerCount(streamId);
          broadcastToStream(streamId, 'stream:viewers', { streamId, viewerCount: count });
          broadcastGlobal('stream:viewers', { streamId, viewerCount: count });
          const cachedFrame = latestFrames.get(streamId);
          if (cachedFrame && role === 'viewer') {
            ws.send(JSON.stringify({ event: 'stream:frame', payload: { streamId, frame: cachedFrame } }));
          }
        }
        return;
      }

      if (msg.event === 'stream:leave') {
        const prevStream = meta.streamId;
        meta.streamId = null;
        meta.role = null;
        if (prevStream) {
          const count = getStreamViewerCount(prevStream);
          broadcastToStream(prevStream, 'stream:viewers', { streamId: prevStream, viewerCount: count });
          broadcastGlobal('stream:viewers', { streamId: prevStream, viewerCount: count });
        }
        return;
      }

      if (msg.event === 'stream:frame') {
        const streamId = typeof payload.streamId === 'string' ? payload.streamId : null;
        const frame = typeof payload.frame === 'string' ? payload.frame : null;
        if (!streamId || !frame) return;
        const stream = store.db.streams.find((s) => s.id === streamId && s.isLive);
        if (!stream || !meta.userId || stream.channelId !== meta.userId) return;
        latestFrames.set(streamId, frame);
        broadcastToStream(streamId, 'stream:frame', { streamId, frame }, meta);
        return;
      }

      if (msg.event === 'stream:chat') {
        const streamId = typeof payload.streamId === 'string' ? payload.streamId : null;
        const text = typeof payload.text === 'string' ? payload.text.trim().slice(0, 300) : '';
        if (!streamId || !text || !meta.userId) return;
        const user = store.db.users.find((u) => u.id === meta.userId);
        if (!user) return;

        const chatMsg = {
          id: `chat_${crypto.randomBytes(6).toString('hex')}`,
          streamId,
          userId: user.id,
          userName: user.name,
          userHandle: user.handle,
          userAvatar: user.avatarUrl,
          text,
          createdAt: new Date().toISOString(),
        };
        store.db.liveChat.push(chatMsg);
        if (store.db.liveChat.length > 500) {
          store.db.liveChat = store.db.liveChat.slice(-500);
        }
        store.save();
        broadcastToStream(streamId, 'stream:chat', chatMsg);
      }
    } catch {
      // Ignore malformed socket payloads
    }
  });

  ws.on('close', () => {
    const prevStream = meta.streamId;
    clients.delete(meta);
    if (prevStream) {
      const count = getStreamViewerCount(prevStream);
      broadcastToStream(prevStream, 'stream:viewers', { streamId: prevStream, viewerCount: count });
      broadcastGlobal('stream:viewers', { streamId: prevStream, viewerCount: count });
    }
  });
});

// ============================================================================
// AUTH & ACCOUNT ROUTES
// ============================================================================
app.get('/api/auth/me', (req, res) => {
  const user = getAuthUser(req);
  const demoAccounts = store.db.users
    .filter((u) => u.isDemo)
    .map((u) => store.sanitizePublicUser(u, user?.id ?? null));
  res.json({
    user: user ? store.sanitizeAuthUser(user) : null,
    demoAccounts,
  });
});

function createAutoChannelIdentity(email: string): { name: string; handle: string } {
  const local = email.split('@')[0] || 'creator';
  const words = local
    .replace(/[._-]+/g, ' ')
    .replace(/[^a-zA-Z0-9 ]/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3);
  const prettyName =
    words.length > 0
      ? words.map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ')
      : 'ZetFlix Creator';
  const suffix = crypto.randomInt(100, 999);
  const baseHandle = local.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 18) || 'zetflix';
  let handle = `${baseHandle}_${suffix}`;
  while (store.db.users.some((u) => u.handle.toLowerCase() === handle.toLowerCase())) {
    handle = `${baseHandle}_${crypto.randomInt(1000, 9999)}`;
  }
  return { name: `${prettyName} ${suffix}`, handle };
}

app.post('/api/auth/continue', (req, res) => {
  const { email, password } = req.body as Record<string, string>;
  const cleanEmail = (email ?? '').trim().toLowerCase();
  const cleanPassword = password ?? '';

  if (!cleanEmail || !cleanEmail.includes('@') || cleanPassword.length < 4) {
    res.status(400).json({ error: 'Please enter a valid Gmail/email and a password (4+ characters).' });
    return;
  }

  let user = store.db.users.find((u) => u.email.toLowerCase() === cleanEmail);
  let isNewAccount = false;

  if (user) {
    if (!verifyPassword(cleanPassword, user.passwordHash)) {
      res.status(401).json({ error: 'Incorrect password for this account.' });
      return;
    }
  } else {
    isNewAccount = true;
    const identity = createAutoChannelIdentity(cleanEmail);
    user = {
      id: `user_${crypto.randomBytes(6).toString('hex')}`,
      name: identity.name,
      handle: identity.handle,
      email: cleanEmail,
      passwordHash: hashPassword(cleanPassword),
      avatarUrl: `/api/artwork/avatar-${identity.handle.slice(0, 2).toLowerCase()}`,
      bannerUrl: '/api/artwork/banner-code',
      bio: 'Creator on ZetFlix.',
      createdAt: new Date().toISOString(),
      settings: defaultSettings(),
    };
    store.db.users.push(user);
  }

  const token = crypto.randomBytes(24).toString('hex');
  store.db.sessions.push({ token, userId: user.id, createdAt: new Date().toISOString() });
  store.save();

  res.status(isNewAccount ? 201 : 200).json({
    token,
    user: store.sanitizeAuthUser(user),
    isNewAccount,
  });
});

app.post('/api/auth/firebase', async (req, res) => {
  const { idToken } = req.body as { idToken?: string };
  if (!idToken || typeof idToken !== 'string') {
    res.status(400).json({ error: 'Firebase ID token is required.' });
    return;
  }

  try {
    const cfgPath = path.join(process.cwd(), 'firebase-applet-config.json');
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as { apiKey?: string };
    if (!cfg.apiKey) {
      res.status(500).json({ error: 'Firebase configuration missing on server.' });
      return;
    }

    const verifyResp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(cfg.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    const verifyData = (await verifyResp.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        emailVerified?: boolean;
        displayName?: string;
        photoUrl?: string;
      }>;
      error?: { message?: string };
    };

    const fbUser = verifyData.users?.[0];
    if (!verifyResp.ok || !fbUser?.email) {
      res.status(401).json({ error: 'Invalid or expired Google sign-in token.' });
      return;
    }

    const cleanEmail = fbUser.email.trim().toLowerCase();
    let user = store.db.users.find((u) => u.email.toLowerCase() === cleanEmail);
    let isNewAccount = false;

    if (!user) {
      isNewAccount = true;
      const identity = createAutoChannelIdentity(cleanEmail);
      const displayName = fbUser.displayName?.trim().slice(0, 60) || identity.name;
      user = {
        id: `user_${crypto.randomBytes(6).toString('hex')}`,
        name: displayName,
        handle: identity.handle,
        email: cleanEmail,
        passwordHash: hashPassword(crypto.randomBytes(16).toString('hex')),
        avatarUrl: fbUser.photoUrl || `/api/artwork/avatar-${identity.handle.slice(0, 2).toLowerCase()}`,
        bannerUrl: '/api/artwork/banner-code',
        bio: 'Creator on ZetFlix.',
        createdAt: new Date().toISOString(),
        settings: defaultSettings(),
      };
      store.db.users.push(user);
    }

    const token = crypto.randomBytes(24).toString('hex');
    store.db.sessions.push({ token, userId: user.id, createdAt: new Date().toISOString() });
    store.save();

    res.status(isNewAccount ? 201 : 200).json({
      token,
      user: store.sanitizeAuthUser(user),
      isNewAccount,
    });
  } catch {
    res.status(500).json({ error: 'Could not verify Firebase sign-in.' });
  }
});

app.post('/api/auth/register', (req, res) => {
  const { email, password } = req.body as Record<string, string>;
  const cleanEmail = (email ?? '').trim().toLowerCase();
  const cleanPassword = password ?? '';

  if (!cleanEmail || !cleanEmail.includes('@') || cleanPassword.length < 4) {
    res.status(400).json({ error: 'Valid Gmail/email and password (4+ chars) are required.' });
    return;
  }
  if (store.db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const identity = createAutoChannelIdentity(cleanEmail);
  const newUser: UserRecord = {
    id: `user_${crypto.randomBytes(6).toString('hex')}`,
    name: identity.name,
    handle: identity.handle,
    email: cleanEmail,
    passwordHash: hashPassword(cleanPassword),
    avatarUrl: `/api/artwork/avatar-${identity.handle.slice(0, 2).toLowerCase()}`,
    bannerUrl: '/api/artwork/banner-code',
    bio: 'Creator on ZetFlix.',
    createdAt: new Date().toISOString(),
    settings: defaultSettings(),
  };

  store.db.users.push(newUser);
  const token = crypto.randomBytes(24).toString('hex');
  store.db.sessions.push({ token, userId: newUser.id, createdAt: new Date().toISOString() });
  store.save();

  res.status(201).json({
    token,
    user: store.sanitizeAuthUser(newUser),
  });
});

app.post('/api/auth/login', (req, res) => {
  const { identifier, password, demoUserId } = req.body as Record<string, string>;
  let user: UserRecord | undefined;

  if (demoUserId) {
    user = store.db.users.find((u) => u.id === demoUserId && u.isDemo);
    if (!user) {
      res.status(404).json({ error: 'Demo account not found.' });
      return;
    }
  } else {
    const cleanId = (identifier ?? '').trim().toLowerCase().replace(/^@/, '');
    user = store.db.users.find(
      (u) => u.email.toLowerCase() === cleanId || u.handle.toLowerCase() === cleanId
    );
    if (!user || !verifyPassword(password ?? '', user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email/handle or password.' });
      return;
    }
  }

  const token = crypto.randomBytes(24).toString('hex');
  store.db.sessions.push({ token, userId: user.id, createdAt: new Date().toISOString() });
  store.save();

  res.json({
    token,
    user: store.sanitizeAuthUser(user),
  });
});

app.post('/api/auth/logout', (req, res) => {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    store.db.sessions = store.db.sessions.filter((s) => s.token !== token);
    store.save();
  }
  res.json({ ok: true });
});

app.put('/api/account/profile', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { name, handle, bio, avatarUrl, bannerUrl } = req.body as Partial<UserRecord>;

  if (typeof name === 'string' && name.trim()) {
    user.name = name.trim().slice(0, 60);
  }
  if (typeof handle === 'string' && handle.trim()) {
    const cleanHandle = handle.trim().replace(/^@+/, '').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 32);
    if (!cleanHandle) {
      res.status(400).json({ error: 'Handle must contain letters, numbers, or underscores.' });
      return;
    }
    const conflict = store.db.users.find(
      (u) => u.id !== user.id && u.handle.toLowerCase() === cleanHandle.toLowerCase()
    );
    if (conflict) {
      res.status(409).json({ error: 'That @handle is already taken by another channel.' });
      return;
    }
    user.handle = cleanHandle;
  }
  if (typeof bio === 'string') {
    user.bio = bio.trim().slice(0, 500);
  }
  if (typeof avatarUrl === 'string' && avatarUrl.trim()) {
    user.avatarUrl = avatarUrl.trim();
  }
  if (typeof bannerUrl === 'string' && bannerUrl.trim()) {
    user.bannerUrl = bannerUrl.trim();
  }

  store.save();
  res.json({ user: store.sanitizeAuthUser(user) });
});

app.put('/api/account/settings', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const incoming = req.body as Partial<UserSettings>;
  const allowedQualities = [
    'Auto',
    '144p',
    '240p',
    '360p',
    '480p',
    '720p 60',
    '1080p 60 HD',
    '1080p 60 Prime HD',
  ];
  const requestedMembership =
    incoming.membershipPlan &&
    ['none', 'individual', 'family', 'student'].includes(incoming.membershipPlan)
      ? incoming.membershipPlan
      : user.settings.membershipPlan;

  const requestedQuality =
    incoming.defaultQuality && allowedQualities.includes(incoming.defaultQuality)
      ? incoming.defaultQuality
      : undefined;

  if (requestedQuality === '1080p 60 Prime HD' && requestedMembership === 'none') {
    res.status(403).json({
      error: '1080p 60 Prime HD requires an active ZetFlix subscription.',
    });
    return;
  }

  user.settings = {
    ...defaultSettings(),
    ...user.settings,
    ...(typeof incoming.autoplay === 'boolean' ? { autoplay: incoming.autoplay } : {}),
    ...(requestedQuality ? { defaultQuality: requestedQuality } : {}),
    ...(typeof incoming.shortsMuted === 'boolean' ? { shortsMuted: incoming.shortsMuted } : {}),
    ...(incoming.interfaceMode && ['auto', 'desktop', 'android', 'ios', 'tablet'].includes(incoming.interfaceMode)
      ? { interfaceMode: incoming.interfaceMode }
      : {}),
    ...(typeof incoming.privateSubscriptions === 'boolean'
      ? { privateSubscriptions: incoming.privateSubscriptions }
      : {}),
    ...(typeof incoming.pauseHistory === 'boolean' ? { pauseHistory: incoming.pauseHistory } : {}),
    ...(typeof incoming.notifyUploads === 'boolean' ? { notifyUploads: incoming.notifyUploads } : {}),
    ...(typeof incoming.notifyLive === 'boolean' ? { notifyLive: incoming.notifyLive } : {}),
    ...(typeof incoming.notifyComments === 'boolean' ? { notifyComments: incoming.notifyComments } : {}),
    ...(typeof incoming.location === 'string' && incoming.location.trim()
      ? { location: incoming.location.trim().slice(0, 80) }
      : {}),
    ...(typeof incoming.restrictedMode === 'boolean'
      ? { restrictedMode: incoming.restrictedMode }
      : {}),
    ...(typeof incoming.screenTimeLimitMins === 'number' &&
    incoming.screenTimeLimitMins >= 0 &&
    incoming.screenTimeLimitMins <= 480
      ? { screenTimeLimitMins: incoming.screenTimeLimitMins }
      : {}),
    ...(incoming.membershipPlan &&
    ['none', 'individual', 'family', 'student'].includes(incoming.membershipPlan)
      ? { membershipPlan: incoming.membershipPlan }
      : {}),
    ...(typeof incoming.subtitlesEnabled === 'boolean'
      ? { subtitlesEnabled: incoming.subtitlesEnabled }
      : {}),
    ...(typeof incoming.stableVolume === 'boolean'
      ? { stableVolume: incoming.stableVolume }
      : {}),
    ...(typeof incoming.volumeBoost === 'boolean'
      ? { volumeBoost: incoming.volumeBoost }
      : {}),
    ...(typeof incoming.playbackSpeed === 'number' &&
    incoming.playbackSpeed >= 0.125 &&
    incoming.playbackSpeed <= 3
      ? { playbackSpeed: incoming.playbackSpeed }
      : {}),
    ...(Array.isArray(incoming.familyMembers)
      ? {
          familyMembers: incoming.familyMembers
            .filter(
              (m) =>
                m &&
                typeof m.id === 'string' &&
                typeof m.name === 'string' &&
                (m.role === 'Teen' || m.role === 'Kid')
            )
            .slice(0, 10),
        }
      : {}),
  };
  store.save();
  res.json({ user: store.sanitizeAuthUser(user) });
});

app.put('/api/account/password', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { currentPassword, newPassword } = req.body as Record<string, string>;
  if (!verifyPassword(currentPassword ?? '', user.passwordHash)) {
    res.status(400).json({ error: 'Current password is incorrect.' });
    return;
  }
  if (!newPassword || newPassword.length < 4) {
    res.status(400).json({ error: 'New password must be at least 4 characters.' });
    return;
  }
  user.passwordHash = hashPassword(newPassword);
  store.save();
  res.json({ ok: true });
});

// ============================================================================
// FILE UPLOAD ROUTE
// ============================================================================
app.post('/api/upload', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  upload.single('file')(req, res, async (err) => {
    if (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'No file attached.' });
      return;
    }

    const ext = path.extname(req.file.filename).toLowerCase();
    const isVideo = req.file.mimetype.startsWith('video/') || VIDEO_EXTS.has(ext);
    if (isVideo) {
      try {
        const processed = await processUploadedVideo(UPLOADS_DIR, req.file.filename);
        const finalExt = path.extname(processed.filename).toLowerCase();
        const finalMime = finalExt === '.webm' ? 'video/webm' : 'video/mp4';
        res.status(201).json({
          url: processed.url,
          primeUrl: processed.primeUrl,
          thumbnailUrl: processed.thumbnailUrl,
          duration: processed.duration,
          wasNormalUpscaledToHD: processed.wasNormalUpscaledToHD,
          qualityStatus: processed.qualityStatus,
          width: processed.width,
          height: processed.height,
          mimeType: finalMime,
          size: req.file.size,
          originalName: req.file.originalname,
        });
      } catch (processErr) {
        console.error('Video processing error:', processErr);
        res.status(201).json({
          url: `/uploads/${req.file.filename}`,
          primeUrl: `/uploads/${req.file.filename}`,
          thumbnailUrl: '',
          duration: '',
          wasNormalUpscaledToHD: false,
          qualityStatus: 'HD',
          mimeType: req.file.mimetype || 'video/mp4',
          size: req.file.size,
          originalName: req.file.originalname,
        });
      }
      return;
    }

    res.status(201).json({
      url: `/uploads/${req.file.filename}`,
      mimeType: req.file.mimetype,
      size: req.file.size,
      originalName: req.file.originalname,
    });
  });
});

// ============================================================================
// VIDEOS & SHORTS ROUTES
// ============================================================================
app.get('/api/videos', (req, res) => {
  const currentUser = getAuthUser(req);
  const currentUserId = currentUser?.id ?? null;
  const { type, category, channelId, subscriptionsOnly, includePrivate } = req.query as Record<string, string>;

  let list = store.db.videos.filter((v) => {
    if (v.visibility === 'published') return true;
    if (includePrivate === 'true' && currentUserId && v.channelId === currentUserId) return true;
    return false;
  });

  if (type === 'short') list = list.filter((v) => v.isShort);
  if (type === 'video') list = list.filter((v) => !v.isShort);
  if (category && category !== 'All') {
    list = list.filter((v) => v.category.toLowerCase() === category.toLowerCase());
  }
  if (channelId) {
    list = list.filter((v) => v.channelId === channelId);
  }
  if (subscriptionsOnly === 'true') {
    if (!currentUserId) {
      res.json({ videos: [] });
      return;
    }
    const subChannelIds = new Set(
      store.db.subscriptions.filter((s) => s.subscriberId === currentUserId).map((s) => s.channelId)
    );
    list = list.filter((v) => subChannelIds.has(v.channelId));
  }

  list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  res.json({ videos: list.map((v) => enrichVideo(v, currentUserId)) });
});

app.post('/api/videos', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const {
    title,
    description,
    videoUrl,
    primeVideoUrl,
    qualityStatus,
    thumbnailUrl,
    duration,
    category,
    tags,
    isShort,
    visibility,
  } = req.body as Omit<Partial<VideoRecord>, 'tags'> & { tags?: string[] | string };

  const cleanTitle = (title ?? '').trim();
  const cleanVideoUrl = (videoUrl ?? '').trim();
  if (!cleanTitle || !cleanVideoUrl) {
    res.status(400).json({ error: 'Title and video file or URL are required.' });
    return;
  }

  const parsedTags = Array.isArray(tags)
    ? tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean)
    : typeof tags === 'string'
      ? tags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean)
      : [];

  const finalVisibility: VideoRecord['visibility'] =
    visibility === 'private' || visibility === 'unlisted' ? visibility : 'published';

  let resolvedThumbUrl = (thumbnailUrl ?? '').trim();
  if (!resolvedThumbUrl && cleanVideoUrl.startsWith('/uploads/')) {
    const filePart = path.basename(cleanVideoUrl);
    const stem = filePart.replace(/(_hd|_prime)?\.[^.]+$/, '');
    const autoThumbName = `${stem}_thumb.jpg`;
    if (fs.existsSync(path.join(UPLOADS_DIR, autoThumbName))) {
      resolvedThumbUrl = `/uploads/${autoThumbName}`;
    }
  }

  const newVideo: VideoRecord = {
    id: `${isShort ? 'short' : 'vid'}_${crypto.randomBytes(6).toString('hex')}`,
    channelId: user.id,
    title: cleanTitle.slice(0, 140),
    description: (description ?? '').trim().slice(0, 2000),
    videoUrl: cleanVideoUrl,
    ...(typeof primeVideoUrl === 'string' && primeVideoUrl.trim()
      ? { primeVideoUrl: primeVideoUrl.trim() }
      : {}),
    ...(typeof qualityStatus === 'string' && qualityStatus.trim()
      ? { qualityStatus: qualityStatus.trim() }
      : {}),
    thumbnailUrl:
      resolvedThumbUrl ||
      (isShort ? '/api/artwork/short-code' : '/api/artwork/thumb-coding'),
    duration: (duration ?? '').trim() || (isShort ? '0:30' : '01:00'),
    category: (category ?? 'Coding').trim() || 'Coding',
    tags: parsedTags,
    isShort: Boolean(isShort),
    visibility: finalVisibility,
    views: 0,
    likedBy: [],
    createdAt: new Date().toISOString(),
  };

  store.db.videos.unshift(newVideo);
  store.save();

  const enriched = enrichVideo(newVideo, user.id);
  if (finalVisibility === 'published') {
    broadcastGlobal('content:published', { kind: newVideo.isShort ? 'short' : 'video', item: enriched });
  }

  res.status(201).json({ video: enriched });
});

app.put('/api/videos/:id', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const video = store.db.videos.find((v) => v.id === req.params.id);
  if (!video) {
    res.status(404).json({ error: 'Video not found.' });
    return;
  }
  if (video.channelId !== user.id) {
    res.status(403).json({ error: 'You can only edit your own videos.' });
    return;
  }

  const { title, description, category, visibility } = req.body as Partial<VideoRecord>;
  if (typeof title === 'string' && title.trim()) video.title = title.trim().slice(0, 140);
  if (typeof description === 'string') video.description = description.trim().slice(0, 2000);
  if (typeof category === 'string' && category.trim()) video.category = category.trim();
  if (visibility && ['published', 'unlisted', 'private'].includes(visibility)) {
    video.visibility = visibility;
  }
  store.save();
  res.json({ video: enrichVideo(video, user.id) });
});

app.delete('/api/videos/:id', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const video = store.db.videos.find((v) => v.id === req.params.id);
  if (!video) {
    res.status(404).json({ error: 'Video not found.' });
    return;
  }
  if (video.channelId !== user.id) {
    res.status(403).json({ error: 'You can only delete your own videos.' });
    return;
  }
  store.db.videos = store.db.videos.filter((v) => v.id !== video.id);
  store.db.comments = store.db.comments.filter((c) => !(c.targetType === 'video' && c.targetId === video.id));
  store.db.history = store.db.history.filter((h) => h.videoId !== video.id);
  store.save();
  res.json({ ok: true });
});

app.post('/api/videos/:id/view', (req, res) => {
  const video = store.db.videos.find((v) => v.id === req.params.id);
  if (!video) {
    res.status(404).json({ error: 'Video not found.' });
    return;
  }
  video.views += 1;
  store.save();
  res.json({ views: video.views });
});

app.post('/api/videos/:id/like', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const video = store.db.videos.find((v) => v.id === req.params.id);
  if (!video) {
    res.status(404).json({ error: 'Video not found.' });
    return;
  }
  video.dislikedBy = video.dislikedBy ?? [];
  const idx = video.likedBy.indexOf(user.id);
  let isLiked = false;
  if (idx >= 0) {
    video.likedBy.splice(idx, 1);
  } else {
    video.likedBy.push(user.id);
    video.dislikedBy = video.dislikedBy.filter((id) => id !== user.id);
    isLiked = true;
  }
  store.save();
  res.json({
    isLiked,
    likesCount: video.likedBy.length,
    isDisliked: video.dislikedBy.includes(user.id),
    dislikesCount: video.dislikedBy.length,
  });
});

app.post('/api/videos/:id/dislike', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const video = store.db.videos.find((v) => v.id === req.params.id);
  if (!video) {
    res.status(404).json({ error: 'Video not found.' });
    return;
  }
  video.dislikedBy = video.dislikedBy ?? [];
  const idx = video.dislikedBy.indexOf(user.id);
  let isDisliked = false;
  if (idx >= 0) {
    video.dislikedBy.splice(idx, 1);
  } else {
    video.dislikedBy.push(user.id);
    video.likedBy = video.likedBy.filter((id) => id !== user.id);
    isDisliked = true;
  }
  store.save();
  res.json({
    isDisliked,
    dislikesCount: video.dislikedBy.length,
    isLiked: video.likedBy.includes(user.id),
    likesCount: video.likedBy.length,
  });
});

app.post('/api/videos/:id/save', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const video = store.db.videos.find((v) => v.id === req.params.id);
  if (!video) {
    res.status(404).json({ error: 'Video not found.' });
    return;
  }
  user.settings.savedVideoIds = user.settings.savedVideoIds ?? [];
  const idx = user.settings.savedVideoIds.indexOf(video.id);
  let isSaved = false;
  if (idx >= 0) {
    user.settings.savedVideoIds.splice(idx, 1);
  } else {
    user.settings.savedVideoIds.unshift(video.id);
    isSaved = true;
  }
  store.save();
  res.json({ isSaved, savedVideoIds: user.settings.savedVideoIds });
});

app.get('/api/videos/:id/comments', (req, res) => {
  const items = store.db.comments
    .filter((c) => c.targetType === 'video' && c.targetId === req.params.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map((c) => {
      const author = store.db.users.find((u) => u.id === c.userId);
      return {
        ...c,
        userName: author?.name ?? 'User',
        userHandle: author?.handle ?? 'user',
        userAvatar: author?.avatarUrl ?? '/api/artwork/avatar-om',
      };
    });
  res.json({ comments: items });
});

app.post('/api/videos/:id/comments', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const video = store.db.videos.find((v) => v.id === req.params.id);
  if (!video) {
    res.status(404).json({ error: 'Video not found.' });
    return;
  }
  const text = String(req.body?.text ?? '').trim().slice(0, 600);
  if (!text) {
    res.status(400).json({ error: 'Comment cannot be empty.' });
    return;
  }
  const comment = {
    id: `cmt_${crypto.randomBytes(6).toString('hex')}`,
    targetType: 'video' as const,
    targetId: video.id,
    userId: user.id,
    text,
    createdAt: new Date().toISOString(),
  };
  store.db.comments.unshift(comment);
  store.save();
  res.status(201).json({
    comment: {
      ...comment,
      userName: user.name,
      userHandle: user.handle,
      userAvatar: user.avatarUrl,
    },
  });
});

// ============================================================================
// CHANNELS & SUBSCRIPTIONS ROUTES (1 SUBSCRIPTION = +1 EXACT COUNT)
// ============================================================================
app.get('/api/channels', (req, res) => {
  const currentUser = getAuthUser(req);
  const currentUserId = currentUser?.id ?? null;
  const channels = store.db.users.map((u) => store.sanitizePublicUser(u, currentUserId));
  res.json({ channels });
});

app.get('/api/channels/:id', (req, res) => {
  const currentUser = getAuthUser(req);
  const currentUserId = currentUser?.id ?? null;
  const channel = store.db.users.find((u) => u.id === req.params.id || u.handle === req.params.id);
  if (!channel) {
    res.status(404).json({ error: 'Channel not found.' });
    return;
  }

  const isOwner = currentUserId === channel.id;
  const videos = store.db.videos
    .filter((v) => v.channelId === channel.id && (v.visibility === 'published' || isOwner))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map((v) => enrichVideo(v, currentUserId));

  const posts = store.db.posts
    .filter((p) => p.channelId === channel.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map((p) => enrichPost(p, currentUserId));

  const streams = store.db.streams
    .filter((s) => s.channelId === channel.id)
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())
    .map((s) => enrichStream(s, currentUserId));

  res.json({
    channel: store.sanitizePublicUser(channel, currentUserId),
    videos,
    posts,
    streams,
  });
});

app.post('/api/channels/:id/subscribe', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const channel = store.db.users.find((u) => u.id === req.params.id);
  if (!channel) {
    res.status(404).json({ error: 'Channel not found.' });
    return;
  }
  if (channel.id === user.id) {
    res.status(400).json({ error: 'You cannot subscribe to your own channel.' });
    return;
  }

  const existingIndex = store.db.subscriptions.findIndex(
    (s) => s.subscriberId === user.id && s.channelId === channel.id
  );
  let subscribed = false;
  if (existingIndex >= 0) {
    store.db.subscriptions.splice(existingIndex, 1);
  } else {
    store.db.subscriptions.push({
      id: `sub_${crypto.randomBytes(6).toString('hex')}`,
      subscriberId: user.id,
      channelId: channel.id,
      createdAt: new Date().toISOString(),
    });
    subscribed = true;
  }

  store.save();
  const subscriberCount = store.getSubscriberCount(channel.id);
  broadcastGlobal('channel:subscribed', { channelId: channel.id, subscriberCount });

  res.json({ subscribed, subscriberCount, channelId: channel.id });
});

// ============================================================================
// COMMUNITY POSTS ROUTES (TEXT, IMAGE, POLL, QUIZ, VIDEO)
// ============================================================================
app.get('/api/posts', (req, res) => {
  const currentUser = getAuthUser(req);
  const currentUserId = currentUser?.id ?? null;
  const { channelId, postType } = req.query as Record<string, string>;

  let list = [...store.db.posts];
  if (channelId) list = list.filter((p) => p.channelId === channelId);
  if (postType && postType !== 'all') list = list.filter((p) => p.postType === postType);

  list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  res.json({ posts: list.map((p) => enrichPost(p, currentUserId)) });
});

app.post('/api/posts', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const {
    postType,
    content,
    imageUrl,
    attachedVideoId,
    pollOptions,
    correctOptionIndex,
    quizExplanation,
  } = req.body as {
    postType?: PostRecord['postType'];
    content?: string;
    imageUrl?: string;
    attachedVideoId?: string;
    pollOptions?: string[];
    correctOptionIndex?: number;
    quizExplanation?: string;
  };

  const cleanContent = (content ?? '').trim();
  if (!cleanContent) {
    res.status(400).json({ error: 'Post content is required.' });
    return;
  }

  const finalType: PostRecord['postType'] =
    postType && ['text', 'image', 'poll', 'quiz', 'video'].includes(postType) ? postType : 'text';

  let mappedOptions: PostRecord['pollOptions'];
  let correctOptionId: string | undefined;

  if (finalType === 'poll' || finalType === 'quiz') {
    const cleanOpts = (pollOptions ?? []).map((o) => String(o).trim()).filter(Boolean).slice(0, 6);
    if (cleanOpts.length < 2) {
      res.status(400).json({ error: 'Polls and quizzes require at least 2 options.' });
      return;
    }
    mappedOptions = cleanOpts.map((text, idx) => ({
      id: `opt_${crypto.randomBytes(4).toString('hex')}_${idx}`,
      text: text.slice(0, 120),
      voterIds: [],
    }));
    if (finalType === 'quiz') {
      const targetIdx =
        typeof correctOptionIndex === 'number' &&
        correctOptionIndex >= 0 &&
        correctOptionIndex < mappedOptions.length
          ? correctOptionIndex
          : 0;
      correctOptionId = mappedOptions[targetIdx].id;
    }
  }

  const newPost: PostRecord = {
    id: `post_${crypto.randomBytes(6).toString('hex')}`,
    channelId: user.id,
    postType: finalType,
    content: cleanContent.slice(0, 2000),
    imageUrl: finalType === 'image' && imageUrl ? imageUrl.trim() : undefined,
    attachedVideoId: finalType === 'video' && attachedVideoId ? attachedVideoId : undefined,
    pollOptions: mappedOptions,
    correctOptionId,
    quizExplanation: finalType === 'quiz' ? (quizExplanation ?? '').trim().slice(0, 300) : undefined,
    likedBy: [],
    createdAt: new Date().toISOString(),
  };

  store.db.posts.unshift(newPost);
  store.save();

  const enriched = enrichPost(newPost, user.id);
  broadcastGlobal('content:published', { kind: 'post', item: enriched });
  res.status(201).json({ post: enriched });
});

app.post('/api/posts/:id/vote', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const post = store.db.posts.find((p) => p.id === req.params.id);
  if (!post || !post.pollOptions) {
    res.status(404).json({ error: 'Poll or quiz not found.' });
    return;
  }
  const { optionId } = req.body as { optionId?: string };
  const targetOpt = post.pollOptions.find((o) => o.id === optionId);
  if (!targetOpt) {
    res.status(400).json({ error: 'Invalid option.' });
    return;
  }

  // Remove previous vote by this user so each user gets 1 vote
  for (const opt of post.pollOptions) {
    opt.voterIds = opt.voterIds.filter((uid) => uid !== user.id);
  }
  targetOpt.voterIds.push(user.id);
  store.save();
  res.json({ post: enrichPost(post, user.id) });
});

app.post('/api/posts/:id/like', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const post = store.db.posts.find((p) => p.id === req.params.id);
  if (!post) {
    res.status(404).json({ error: 'Post not found.' });
    return;
  }
  const idx = post.likedBy.indexOf(user.id);
  let isLiked = false;
  if (idx >= 0) {
    post.likedBy.splice(idx, 1);
  } else {
    post.likedBy.push(user.id);
    isLiked = true;
  }
  store.save();
  res.json({ isLiked, likesCount: post.likedBy.length });
});

app.get('/api/posts/:id/comments', (req, res) => {
  const items = store.db.comments
    .filter((c) => c.targetType === 'post' && c.targetId === req.params.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map((c) => {
      const author = store.db.users.find((u) => u.id === c.userId);
      return {
        ...c,
        userName: author?.name ?? 'User',
        userHandle: author?.handle ?? 'user',
        userAvatar: author?.avatarUrl ?? '/api/artwork/avatar-om',
      };
    });
  res.json({ comments: items });
});

app.post('/api/posts/:id/comments', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const post = store.db.posts.find((p) => p.id === req.params.id);
  if (!post) {
    res.status(404).json({ error: 'Post not found.' });
    return;
  }
  const text = String(req.body?.text ?? '').trim().slice(0, 600);
  if (!text) {
    res.status(400).json({ error: 'Comment cannot be empty.' });
    return;
  }
  const comment = {
    id: `cmt_${crypto.randomBytes(6).toString('hex')}`,
    targetType: 'post' as const,
    targetId: post.id,
    userId: user.id,
    text,
    createdAt: new Date().toISOString(),
  };
  store.db.comments.unshift(comment);
  store.save();
  res.status(201).json({
    comment: {
      ...comment,
      userName: user.name,
      userHandle: user.handle,
      userAvatar: user.avatarUrl,
    },
  });
});

app.delete('/api/posts/:id', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const post = store.db.posts.find((p) => p.id === req.params.id);
  if (!post) {
    res.status(404).json({ error: 'Post not found.' });
    return;
  }
  if (post.channelId !== user.id) {
    res.status(403).json({ error: 'You can only delete your own posts.' });
    return;
  }
  store.db.posts = store.db.posts.filter((p) => p.id !== post.id);
  store.db.comments = store.db.comments.filter((c) => !(c.targetType === 'post' && c.targetId === post.id));
  store.save();
  res.json({ ok: true });
});

// ============================================================================
// LIVE STREAMING ROUTES
// ============================================================================
app.get('/api/streams', (req, res) => {
  const currentUser = getAuthUser(req);
  const currentUserId = currentUser?.id ?? null;
  const { activeOnly } = req.query as Record<string, string>;

  let list = [...store.db.streams];
  if (activeOnly === 'true') {
    list = list.filter((s) => s.isLive);
  }
  list.sort((a, b) => {
    if (a.isLive !== b.isLive) return a.isLive ? -1 : 1;
    return new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime();
  });

  res.json({ streams: list.map((s) => enrichStream(s, currentUserId)) });
});

app.post('/api/streams', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { title, description, category, thumbnailUrl } = req.body as Record<string, string>;
  const cleanTitle = (title ?? '').trim();
  if (!cleanTitle) {
    res.status(400).json({ error: 'Stream title is required.' });
    return;
  }

  // End any stale active stream for the same user
  for (const existing of store.db.streams) {
    if (existing.channelId === user.id && existing.isLive) {
      existing.isLive = false;
      existing.endedAt = new Date().toISOString();
    }
  }

  const stream: LiveStreamRecord = {
    id: `live_${crypto.randomBytes(6).toString('hex')}`,
    channelId: user.id,
    title: cleanTitle.slice(0, 140),
    description: (description ?? '').trim().slice(0, 1000),
    category: (category ?? 'Live').trim() || 'Live',
    thumbnailUrl: (thumbnailUrl ?? '').trim() || user.bannerUrl || '/api/artwork/thumb-coding',
    isLive: true,
    startedAt: new Date().toISOString(),
  };

  store.db.streams.unshift(stream);
  store.save();

  const enriched = enrichStream(stream, user.id);
  broadcastGlobal('stream:started', enriched);
  res.status(201).json({ stream: enriched });
});

app.post('/api/streams/:id/end', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const stream = store.db.streams.find((s) => s.id === req.params.id);
  if (!stream) {
    res.status(404).json({ error: 'Live stream not found.' });
    return;
  }
  if (stream.channelId !== user.id) {
    res.status(403).json({ error: 'Only the stream host can end this stream.' });
    return;
  }

  const { recordingUrl, duration, publishVod } = req.body as {
    recordingUrl?: string;
    duration?: string;
    publishVod?: boolean;
  };

  stream.isLive = false;
  stream.endedAt = new Date().toISOString();
  latestFrames.delete(stream.id);

  let publishedVod = null;
  if (publishVod && recordingUrl) {
    const vod: VideoRecord = {
      id: `vid_${crypto.randomBytes(6).toString('hex')}`,
      channelId: user.id,
      title: `${stream.title} (Live Replay)`,
      description: stream.description || 'Recorded live broadcast on ZetFlix.',
      videoUrl: recordingUrl,
      thumbnailUrl: stream.thumbnailUrl,
      duration: duration || '02:00',
      category: stream.category,
      tags: ['live replay', stream.category.toLowerCase()],
      isShort: false,
      visibility: 'published',
      views: 0,
      likedBy: [],
      createdAt: new Date().toISOString(),
    };
    stream.vodVideoId = vod.id;
    store.db.videos.unshift(vod);
    publishedVod = enrichVideo(vod, user.id);
    broadcastGlobal('content:published', { kind: 'video', item: publishedVod });
  }

  store.save();
  broadcastToStream(stream.id, 'stream:ended', { streamId: stream.id, vodVideo: publishedVod });
  broadcastGlobal('stream:ended', { streamId: stream.id });

  res.json({ stream: enrichStream(stream, user.id), vodVideo: publishedVod });
});

app.get('/api/streams/:id/chat', (req, res) => {
  const messages = store.db.liveChat
    .filter((m) => m.streamId === req.params.id)
    .slice(-100);
  res.json({ messages });
});

// ============================================================================
// WATCH HISTORY ROUTES
// ============================================================================
app.get('/api/history', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const items = store.db.history
    .filter((h) => h.userId === user.id)
    .sort((a, b) => new Date(b.watchedAt).getTime() - new Date(a.watchedAt).getTime())
    .map((h) => {
      const video = store.db.videos.find((v) => v.id === h.videoId);
      if (!video) return null;
      return {
        id: h.id,
        watchedAt: h.watchedAt,
        video: enrichVideo(video, user.id),
      };
    })
    .filter(Boolean);
  res.json({ history: items });
});

app.post('/api/history', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  if (user.settings.pauseHistory) {
    res.json({ ok: true, paused: true });
    return;
  }
  const { videoId } = req.body as { videoId?: string };
  if (!videoId) {
    res.status(400).json({ error: 'videoId is required.' });
    return;
  }
  store.db.history = store.db.history.filter(
    (h) => !(h.userId === user.id && h.videoId === videoId)
  );
  store.db.history.unshift({
    id: `hist_${crypto.randomBytes(6).toString('hex')}`,
    userId: user.id,
    videoId,
    watchedAt: new Date().toISOString(),
  });
  if (store.db.history.length > 200) {
    store.db.history = store.db.history.slice(0, 200);
  }
  store.save();
  res.json({ ok: true });
});

app.delete('/api/history/:videoId', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  store.db.history = store.db.history.filter(
    (h) => !(h.userId === user.id && h.videoId === req.params.videoId)
  );
  store.save();
  res.json({ ok: true });
});

app.delete('/api/history', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  store.db.history = store.db.history.filter((h) => h.userId !== user.id);
  store.save();
  res.json({ ok: true });
});

// ============================================================================
// STRICT RELEVANT SEARCH ROUTE
// ============================================================================
app.get('/api/search', (req, res) => {
  const currentUser = getAuthUser(req);
  const currentUserId = currentUser?.id ?? null;
  const rawQuery = String(req.query.q ?? '').trim();
  if (!rawQuery) {
    res.json({ query: '', videos: [], shorts: [], streams: [], posts: [], channels: [] });
    return;
  }

  const normalizedQuery = rawQuery.toLowerCase();
  const tokens = normalizedQuery
    .split(/\s+/)
    .map((t) => t.replace(/[^a-z0-9\u0900-\u097F]/gi, ''))
    .filter((t) => t.length >= 2 || (tokensCountFallback(normalizedQuery) && t.length >= 1));

  function tokensCountFallback(q: string) {
    return q.length <= 2;
  }

  const scoreText = (fields: { text: string; weight: number }[]): number => {
    let score = 0;
    const combined = fields.map((f) => f.text.toLowerCase()).join(' ');
    if (combined.includes(normalizedQuery)) {
      score += 10;
    }

    let matchedTokenCount = 0;
    for (const token of tokens) {
      let tokenMatched = false;
      for (const f of fields) {
        const lower = f.text.toLowerCase();
        if (lower.includes(token)) {
          score += f.weight;
          tokenMatched = true;
          // Word-boundary boost for higher precision
          const words = lower.split(/\W+/);
          if (words.includes(token)) {
            score += f.weight * 0.5;
          }
        }
      }
      if (tokenMatched) matchedTokenCount++;
    }

    // Require either phrase match or at least 50% of search tokens (min 1)
    if (tokens.length > 1 && matchedTokenCount < Math.ceil(tokens.length * 0.5) && !combined.includes(normalizedQuery)) {
      return 0;
    }
    return matchedTokenCount > 0 || combined.includes(normalizedQuery) ? score : 0;
  };

  const publishedVideos = store.db.videos.filter((v) => v.visibility === 'published');
  const scoredVideos = publishedVideos
    .map((v) => {
      const channel = store.db.users.find((u) => u.id === v.channelId);
      const s = scoreText([
        { text: v.title, weight: 5 },
        { text: v.tags.join(' '), weight: 4 },
        { text: v.category, weight: 3 },
        { text: channel?.name ?? '', weight: 3 },
        { text: channel?.handle ?? '', weight: 3 },
        { text: v.description, weight: 1.5 },
      ]);
      return { video: v, score: s };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  const videos = scoredVideos
    .filter((x) => !x.video.isShort)
    .map((x) => enrichVideo(x.video, currentUserId));

  const shorts = scoredVideos
    .filter((x) => x.video.isShort)
    .map((x) => enrichVideo(x.video, currentUserId));

  const channels = store.db.users
    .map((u) => {
      const s = scoreText([
        { text: u.name, weight: 5 },
        { text: u.handle, weight: 5 },
        { text: u.bio, weight: 1.5 },
      ]);
      return { user: u, score: s };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => store.sanitizePublicUser(x.user, currentUserId));

  const streams = store.db.streams
    .filter((st) => st.isLive)
    .map((st) => {
      const channel = store.db.users.find((u) => u.id === st.channelId);
      const s = scoreText([
        { text: st.title, weight: 5 },
        { text: st.category, weight: 3 },
        { text: channel?.name ?? '', weight: 3 },
        { text: st.description, weight: 1.5 },
      ]);
      return { stream: st, score: s };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => enrichStream(x.stream, currentUserId));

  const posts = store.db.posts
    .map((p) => {
      const channel = store.db.users.find((u) => u.id === p.channelId);
      const s = scoreText([
        { text: p.content, weight: 4 },
        { text: channel?.name ?? '', weight: 3 },
        { text: p.pollOptions?.map((o) => o.text).join(' ') ?? '', weight: 2 },
      ]);
      return { post: p, score: s };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => enrichPost(x.post, currentUserId));

  res.json({ query: rawQuery, videos, shorts, streams, posts, channels });
});

// ============================================================================
// VITE DEV MIDDLEWARE OR PRODUCTION STATIC SERVING
// ============================================================================
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`ZetFlix server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
