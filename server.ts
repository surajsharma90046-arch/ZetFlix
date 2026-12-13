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
  hashSessionToken,
  defaultSettings,
  type UserRecord,
  type VideoRecord,
  type PostRecord,
  type LiveStreamRecord,
  type UserSettings,
  type PayoutBatchRecord,
  type PayoutDistributionItem,
} from './server/store.ts';
import { renderArtworkSvg } from './server/artwork.ts';
import { processUploadedVideo } from './server/videoProcessor.ts';

const PORT = 3000;
const app = express();
const httpServer = http.createServer(app);
httpServer.requestTimeout = 15 * 60 * 1000;
httpServer.headersTimeout = 65_000;

const SESSION_TTL_MS = 365 * 24 * 60 * 60 * 1000;
const SESSION_COOKIE_NAME = 'zf_session';

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(express.json({ limit: '15mb' }));

// Origin & CSRF guard on mutating API routes
app.use('/api', (req, res, next) => {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    next();
    return;
  }
  const origin = req.headers.origin;
  const expectedHost = (req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
  if (origin && expectedHost) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== expectedHost) {
        res.status(403).json({ error: 'Cross-origin request blocked.' });
        return;
      }
    } catch {
      res.status(403).json({ error: 'Invalid request origin.' });
      return;
    }
  }
  const hasCookieAuth = Boolean(parseCookies(req.headers.cookie)[SESSION_COOKIE_NAME]);
  const hasBearer = Boolean(req.headers.authorization?.startsWith('Bearer '));
  if (hasCookieAuth && !hasBearer) {
    const customHdr = req.headers['x-requested-with'];
    if (customHdr !== 'ZetFlix' && !origin) {
      res.status(403).json({ error: 'Missing required request verification header.' });
      return;
    }
  }
  next();
});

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
  if (!safeName || safeName === '.' || safeName === '..') {
    res.status(400).json({ error: 'Invalid filename' });
    return;
  }
  let filePath = path.resolve(UPLOADS_DIR, safeName);
  if (!filePath.startsWith(UPLOADS_DIR + path.sep)) {
    res.status(403).json({ error: 'Access denied' });
    return;
  }
  if (!fs.existsSync(filePath) && safeName.endsWith('_prime.mp4')) {
    // Graceful fallback if Double-HD background encode is still finishing
    const base = safeName.slice(0, -'_prime.mp4'.length);
    const candidates = [
      path.resolve(UPLOADS_DIR, `${base}_hd.mp4`),
      path.resolve(UPLOADS_DIR, `${base}.mp4`),
      path.resolve(UPLOADS_DIR, `${base}.webm`),
    ];
    for (const c of candidates) {
      if (c.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(c)) {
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

  const isDownload = req.query.download === '1';
  if (!isDownload && range && contentType.startsWith('video/') && stat.size > 0) {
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
    const headers: Record<string, string | number> = {
      'Content-Length': stat.size,
      'Content-Type': contentType,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=86400',
    };
    if (isDownload) {
      const dlName = (typeof req.query.name === 'string' && req.query.name.trim()
        ? req.query.name.trim().replace(/[^a-zA-Z0-9._-]+/g, '_')
        : path.basename(filePath)
      ).slice(0, 80);
      headers['Content-Disposition'] = `attachment; filename="${dlName}"`;
    }
    res.writeHead(200, headers);
    fs.createReadStream(filePath).pipe(res);
  }
});

// Safe confined download endpoint for uploaded media and public video assets
app.get('/api/download', (req, res) => {
  const target = typeof req.query.path === 'string' ? req.query.path.trim() : '';
  const requestedName = typeof req.query.name === 'string' ? req.query.name.trim() : '';
  if (!target) {
    res.status(400).json({ error: 'Download path is required.' });
    return;
  }

  let resolvedPath = '';
  if (target.startsWith('/uploads/')) {
    const safeName = path.basename(target);
    resolvedPath = path.resolve(UPLOADS_DIR, safeName);
    if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }
  } else if (target.startsWith('/assets/')) {
    const publicAssetsDir = path.resolve(process.cwd(), 'public/assets');
    const rel = target.slice('/assets/'.length).replace(/^\/+/, '');
    resolvedPath = path.resolve(publicAssetsDir, rel);
    if (!resolvedPath.startsWith(publicAssetsDir + path.sep)) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }
  } else {
    res.status(400).json({ error: 'Unsupported download source.' });
    return;
  }

  if (!fs.existsSync(resolvedPath) || !fs.statSync(resolvedPath).isFile()) {
    res.status(404).json({ error: 'File not found.' });
    return;
  }

  const ext = path.extname(resolvedPath).toLowerCase() || '.mp4';
  const baseSafe = (requestedName || path.basename(resolvedPath, ext))
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .slice(0, 64);
  const downloadFilename = `${baseSafe || 'zetflix_media'}${ext}`;
  res.download(resolvedPath, downloadFilename);
});

// Local SVG artwork endpoint
app.get('/api/artwork/:slug', (req, res) => {
  const svg = renderArtworkSvg(req.params.slug);
  res.setHeader('Content-Type', 'image/svg+xml');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.send(svg);
});

function parseCookies(cookieHeader?: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

function appendCookie(res: express.Response, cookieValue: string): void {
  const existing = res.getHeader('Set-Cookie');
  if (!existing) {
    res.setHeader('Set-Cookie', [cookieValue]);
  } else if (Array.isArray(existing)) {
    res.setHeader('Set-Cookie', [...existing, cookieValue]);
  } else {
    res.setHeader('Set-Cookie', [String(existing), cookieValue]);
  }
}

function setSessionCookie(res: express.Response, token: string): void {
  appendCookie(
    res,
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`
  );
}

function clearSessionCookie(res: express.Response): void {
  appendCookie(
    res,
    `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`
  );
}

function clearLegacyLockCookie(res: express.Response): void {
  appendCookie(
    res,
    `zf_account_lock=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`
  );
}

function resolveUserFromToken(token?: string | null): UserRecord | null {
  if (!token) return null;
  const tokenHash = hashSessionToken(token);
  const nowMs = Date.now();
  const session = store.db.sessions.find(
    (s) => s.tokenHash === tokenHash && new Date(s.expiresAt).getTime() > nowMs
  );
  if (!session) return null;
  const user = store.db.users.find((u) => u.id === session.userId && !u.isSystemChannel);
  return user ?? null;
}

function extractSessionToken(req: express.Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const t = authHeader.slice(7).trim();
    if (t) return t;
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies[SESSION_COOKIE_NAME] || null;
}

function getAuthUser(req: express.Request): UserRecord | null {
  return resolveUserFromToken(extractSessionToken(req));
}

function requireAuth(req: express.Request, res: express.Response): UserRecord | null {
  const user = getAuthUser(req);
  if (!user) {
    res.status(401).json({ error: 'Please sign in to perform this action.' });
    return null;
  }
  return user;
}

function createUserSession(res: express.Response, user: UserRecord): string {
  const nowMs = Date.now();
  // Prune expired sessions opportunistically
  store.db.sessions = store.db.sessions.filter(
    (s) => new Date(s.expiresAt).getTime() > nowMs
  );
  const token = crypto.randomBytes(32).toString('hex');
  store.db.sessions.push({
    tokenHash: hashSessionToken(token),
    userId: user.id,
    createdAt: new Date(nowMs).toISOString(),
    expiresAt: new Date(nowMs + SESSION_TTL_MS).toISOString(),
  });
  setSessionCookie(res, token);
  clearLegacyLockCookie(res);
  return token;
}

function sanitizeSafeUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed.slice(0, 1000);
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, 1000);
    }
    return null;
  } catch {
    return null;
  }
}

function isStrongPassword(password: string): boolean {
  return password.length >= 8 && /[a-zA-Z]/.test(password) && /[0-9]/.test(password);
}

const authRateBuckets = new Map<string, number[]>();
function checkAuthRateLimit(req: express.Request, res: express.Response): boolean {
  const key = req.ip || 'unknown';
  const now = Date.now();
  const windowMs = 5 * 60 * 1000;
  const recent = (authRateBuckets.get(key) ?? []).filter((ts) => now - ts < windowMs);
  if (recent.length >= 20) {
    res.status(429).json({ error: 'Too many authentication attempts. Please wait a few minutes.' });
    return false;
  }
  recent.push(now);
  authRateBuckets.set(key, recent);
  return true;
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
    channelHandle: (channel?.handle ?? 'creator').replace(/@+/g, ''),
    channelAvatar: channel?.avatarUrl ?? '',
    channelSubscriberCount: store.getSubscriberCount(v.channelId),
    channelVerified: store.isUserVerified(channel),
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
    channelHandle: (channel?.handle ?? 'creator').replace(/@+/g, ''),
    channelAvatar: channel?.avatarUrl ?? '',
    channelSubscriberCount: store.getSubscriberCount(p.channelId),
    channelVerified: store.isUserVerified(channel),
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
    channelHandle: (channel?.handle ?? 'creator').replace(/@+/g, ''),
    channelAvatar: channel?.avatarUrl ?? '',
    channelSubscriberCount: store.getSubscriberCount(s.channelId),
    channelVerified: store.isUserVerified(channel),
    isSubscribed: store.isSubscribed(currentUserId, s.channelId),
    viewerCount: getStreamViewerCount(s.id),
  };
}

// ============================================================================
// WEBSOCKET SERVER FOR REAL-TIME LIVE STREAMING, CHAT & FEED BROADCASTS
// ============================================================================
const wss = new WebSocketServer({ noServer: true });
httpServer.on('upgrade', (req, socket, head) => {
  try {
    const pathname = new URL(req.url || '/', 'http://localhost').pathname;
    if (pathname === '/ws') {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    }
  } catch {
    socket.destroy();
  }
});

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

function broadcastToUser(userId: string, event: string, payload: unknown) {
  const message = JSON.stringify({ event, payload });
  for (const c of clients) {
    if (c.userId === userId && c.ws.readyState === WebSocket.OPEN) {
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

wss.on('connection', (ws, req) => {
  const cookies = parseCookies(req.headers.cookie);
  const cookieUser = resolveUserFromToken(cookies[SESSION_COOKIE_NAME]);
  const meta: ClientMeta = {
    ws,
    userId: cookieUser?.id ?? null,
    streamId: null,
    role: null,
  };
  clients.add(meta);

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString()) as { event: string; payload?: Record<string, unknown> };
      const payload = msg.payload ?? {};

      if (msg.event === 'auth') {
        const token = typeof payload.token === 'string' ? payload.token : '';
        const authed = resolveUserFromToken(token);
        if (authed) {
          meta.userId = authed.id;
        } else if (!token) {
          meta.userId = cookieUser?.id ?? null;
        }
        return;
      }

      if (msg.event === 'stream:join') {
        const prevStream = meta.streamId;
        const streamId = typeof payload.streamId === 'string' ? payload.streamId : null;
        let role: 'broadcaster' | 'viewer' =
          payload.role === 'broadcaster' ? 'broadcaster' : 'viewer';
        if (role === 'broadcaster') {
          const stream = store.db.streams.find((s) => s.id === streamId && s.isLive);
          if (!stream || !meta.userId || stream.channelId !== meta.userId) {
            role = 'viewer';
          }
        }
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
        if (!streamId || !frame || frame.length > 2_000_000) return;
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
          userVerified: store.isUserVerified(user),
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
function runFirstLoginChannelCleanup(user: UserRecord): void {
  if (user.firstLoginCompleted) return;
  store.purgeUserChannelsAndContent(user.id);
  user.firstLoginCompleted = true;
}

function getOwnedEmailAccounts(email: string, activeUserId: string) {
  const emailLower = email.toLowerCase();
  return store.db.users
    .filter((u) => !u.isSystemChannel && u.email.toLowerCase() === emailLower)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    .map((u) => store.sanitizePublicUser(u, activeUserId));
}

function sortByLastUsedDesc(users: UserRecord[]): UserRecord[] {
  return [...users].sort(
    (a, b) =>
      new Date(b.lastUsedAt || b.createdAt).getTime() -
      new Date(a.lastUsedAt || a.createdAt).getTime()
  );
}

app.get('/api/auth/me', (req, res) => {
  clearLegacyLockCookie(res);
  const user = getAuthUser(req);
  const currentToken = user ? extractSessionToken(req) : null;
  if (user && currentToken) {
    const tokenHash = hashSessionToken(currentToken);
    const session = store.db.sessions.find((s) => s.tokenHash === tokenHash);
    if (session) {
      session.expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
      store.save();
    }
    setSessionCookie(res, currentToken);
  }
  res.json({
    user: user ? store.sanitizeAuthUser(user) : null,
    sessionToken: currentToken,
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
  if (!checkAuthRateLimit(req, res)) return;
  const { email, password } = req.body as Record<string, string>;
  const cleanEmail = (email ?? '').trim().toLowerCase();
  const cleanPassword = password ?? '';

  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }

  const matchingUsers = sortByLastUsedDesc(
    store.db.users.filter((u) => !u.isSystemChannel && u.email.toLowerCase() === cleanEmail)
  );
  let user = matchingUsers.find((u) => verifyPassword(cleanPassword, u.passwordHash)) ?? matchingUsers[0];
  let isNewAccount = false;

  if (user) {
    if (user.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now()) {
      res.status(429).json({ error: 'Account temporarily locked after failed attempts. Try again later.' });
      return;
    }
    if (!verifyPassword(cleanPassword, user.passwordHash)) {
      user.failedLoginAttempts = (user.failedLoginAttempts ?? 0) + 1;
      if (user.failedLoginAttempts >= 5) {
        user.lockedUntil = new Date(Date.now() + 10 * 60 * 1000).toISOString();
      }
      store.save();
      res.status(401).json({ error: 'Incorrect password for this account.' });
      return;
    }
    user.failedLoginAttempts = 0;
    user.lockedUntil = undefined;
    user.lastUsedAt = new Date().toISOString();
    runFirstLoginChannelCleanup(user);
  } else {
    if (!isStrongPassword(cleanPassword)) {
      res.status(400).json({
        error: 'Password must be at least 8 characters and include both letters and numbers.',
      });
      return;
    }
    isNewAccount = true;
    const identity = createAutoChannelIdentity(cleanEmail);
    const nowIso = new Date().toISOString();
    user = {
      id: `user_${crypto.randomBytes(8).toString('hex')}`,
      name: identity.name,
      handle: identity.handle,
      email: cleanEmail,
      passwordHash: hashPassword(cleanPassword),
      avatarUrl: '',
      bannerUrl: '',
      bio: '',
      createdAt: nowIso,
      lastUsedAt: nowIso,
      authProvider: 'password',
      firstLoginCompleted: true,
      settings: defaultSettings(),
    };
    store.db.users.push(user);
    store.purgeUserChannelsAndContent(user.id);
  }

  const token = createUserSession(res, user);
  store.save();

  res.status(isNewAccount ? 201 : 200).json({
    token,
    user: store.sanitizeAuthUser(user),
    isNewAccount,
  });
});

app.post('/api/auth/firebase', async (req, res) => {
  if (!checkAuthRateLimit(req, res)) return;
  const { idToken, replaceExisting } = req.body as {
    idToken?: string;
    replaceExisting?: boolean;
  };
  if (!idToken || typeof idToken !== 'string') {
    res.status(400).json({ error: 'Firebase ID token is required.' });
    return;
  }

  const firebaseApiKey =
    process.env.FIREBASE_API_KEY || 'AIzaSyDIWalefOFNik2SNCj0TxOSbWeyFvkRqmw';

  let fbUser: {
    localId?: string;
    email?: string;
    emailVerified?: boolean;
    displayName?: string;
    photoUrl?: string;
  } | null = null;

  try {
    const verifyRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    const verifyJson = (await verifyRes.json().catch(() => ({}))) as {
      users?: Array<{
        localId?: string;
        email?: string;
        emailVerified?: boolean;
        displayName?: string;
        photoUrl?: string;
      }>;
      error?: { message?: string };
    };
    if (!verifyRes.ok || !Array.isArray(verifyJson.users) || !verifyJson.users[0]) {
      res.status(401).json({
        error: verifyJson.error?.message || 'Invalid or expired Firebase authentication token.',
      });
      return;
    }
    fbUser = verifyJson.users[0];
  } catch {
    res.status(502).json({ error: 'Could not verify Google sign-in token right now.' });
    return;
  }

  const cleanEmail = (fbUser.email || '').trim().toLowerCase();
  const firebaseUid = (fbUser.localId || '').trim();
  if (!cleanEmail || !firebaseUid) {
    res.status(400).json({ error: 'Google account did not provide a valid email address.' });
    return;
  }

  const matchingUsers = sortByLastUsedDesc(
    store.db.users.filter(
      (u) => !u.isSystemChannel && (u.firebaseUid === firebaseUid || u.email.toLowerCase() === cleanEmail)
    )
  );

  let replacedPrevious = false;
  if (replaceExisting && matchingUsers.length > 0) {
    for (const oldUser of matchingUsers) {
      store.permanentlyDeleteUserAccount(oldUser.id);
    }
    replacedPrevious = true;
  }

  let user = replaceExisting ? undefined : matchingUsers[0];
  let isNewAccount = false;

  if (user) {
    user.firebaseUid = firebaseUid;
    if (!user.authProvider) user.authProvider = 'google';
    if (!user.avatarUrl && fbUser.photoUrl) {
      const safePhoto = sanitizeSafeUrl(fbUser.photoUrl);
      if (safePhoto) user.avatarUrl = safePhoto;
    }
    user.failedLoginAttempts = 0;
    user.lockedUntil = undefined;
    user.lastUsedAt = new Date().toISOString();
    runFirstLoginChannelCleanup(user);
  } else {
    isNewAccount = true;
    const identity = createAutoChannelIdentity(cleanEmail);
    const preferredName = (fbUser.displayName || '').trim().slice(0, 60);
    const finalName =
      preferredName.length >= 2 && !store.isNameTaken(preferredName) ? preferredName : identity.name;
    const safePhoto = fbUser.photoUrl ? sanitizeSafeUrl(fbUser.photoUrl) : '';
    const nowIso = new Date().toISOString();
    user = {
      id: `user_${crypto.randomBytes(8).toString('hex')}`,
      name: finalName,
      handle: identity.handle,
      email: cleanEmail,
      passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
      avatarUrl: safePhoto || '',
      bannerUrl: '',
      bio: '',
      createdAt: nowIso,
      lastUsedAt: nowIso,
      authProvider: 'google',
      firebaseUid,
      firstLoginCompleted: true,
      settings: defaultSettings(),
    };
    store.db.users.push(user);
    store.purgeUserChannelsAndContent(user.id);
  }

  const token = createUserSession(res, user);
  store.save();

  res.status(isNewAccount ? 201 : 200).json({
    token,
    user: store.sanitizeAuthUser(user),
    isNewAccount,
    replacedPrevious,
  });
});

app.post('/api/auth/register', (req, res) => {
  if (!checkAuthRateLimit(req, res)) return;
  const { email, password, existingPassword } = req.body as Record<string, string>;
  const cleanEmail = (email ?? '').trim().toLowerCase();
  const cleanPassword = password ?? '';

  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    res.status(400).json({ error: 'Please enter a valid Gmail/email address.' });
    return;
  }
  if (!isStrongPassword(cleanPassword)) {
    res.status(400).json({
      error: 'Password must be at least 8 characters and include both letters and numbers.',
    });
    return;
  }

  const existingUsers = store.db.users.filter(
    (u) => !u.isSystemChannel && u.email.toLowerCase() === cleanEmail
  );
  let replacedPrevious = false;

  if (existingUsers.length > 0) {
    const currentUser = getAuthUser(req);
    const primaryExisting = existingUsers[0];

    const ownsActiveSession = Boolean(currentUser && currentUser.email.toLowerCase() === cleanEmail);
    const matchesPrevPassword =
      Boolean(primaryExisting.passwordHash) &&
      (verifyPassword(existingPassword ?? '', primaryExisting.passwordHash) ||
        verifyPassword(cleanPassword, primaryExisting.passwordHash));

    if (!ownsActiveSession && !matchesPrevPassword) {
      res.status(403).json({
        error:
          'An account with this email already exists. Enter your existing account password to permanently delete the first account and create a new one.',
        code: 'REPLACE_REQUIRES_PASSWORD',
      });
      return;
    }

    for (const oldUser of existingUsers) {
      store.permanentlyDeleteUserAccount(oldUser.id);
    }
    replacedPrevious = true;
  }

  const identity = createAutoChannelIdentity(cleanEmail);
  const nowIso = new Date().toISOString();
  const newUser: UserRecord = {
    id: `user_${crypto.randomBytes(8).toString('hex')}`,
    name: identity.name,
    handle: identity.handle,
    email: cleanEmail,
    passwordHash: hashPassword(cleanPassword),
    avatarUrl: '',
    bannerUrl: '',
    bio: '',
    createdAt: nowIso,
    lastUsedAt: nowIso,
    authProvider: 'password',
    firstLoginCompleted: true,
    settings: defaultSettings(),
  };

  store.db.users.push(newUser);
  store.purgeUserChannelsAndContent(newUser.id);
  const token = createUserSession(res, newUser);
  store.save();

  res.status(201).json({
    token,
    user: store.sanitizeAuthUser(newUser),
    isNewAccount: true,
    replacedPrevious,
  });
});

app.post('/api/auth/login', (req, res) => {
  if (!checkAuthRateLimit(req, res)) return;
  const { identifier, password } = req.body as Record<string, string>;
  const cleanId = (identifier ?? '').trim().toLowerCase().replace(/^@/, '');
  if (!cleanId || !password) {
    res.status(400).json({ error: 'Email/handle and password are required.' });
    return;
  }

  const candidates = sortByLastUsedDesc(
    store.db.users.filter(
      (u) =>
        !u.isSystemChannel &&
        (u.email.toLowerCase() === cleanId || u.handle.toLowerCase() === cleanId)
    )
  );
  if (candidates.length === 0) {
    res.status(401).json({ error: 'Invalid email/handle or password.' });
    return;
  }

  const lockedCandidate = candidates.find(
    (u) => u.lockedUntil && new Date(u.lockedUntil).getTime() > Date.now()
  );
  if (lockedCandidate) {
    res.status(429).json({
      error: 'Too many failed login attempts. Please try again in a few minutes.',
    });
    return;
  }

  const user = candidates.find((u) => verifyPassword(password, u.passwordHash));
  if (!user) {
    const primary = candidates[0];
    primary.failedLoginAttempts = (primary.failedLoginAttempts ?? 0) + 1;
    if (primary.failedLoginAttempts >= 5) {
      primary.lockedUntil = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    }
    store.save();
    res.status(401).json({ error: 'Invalid email/handle or password.' });
    return;
  }

  user.failedLoginAttempts = 0;
  user.lockedUntil = undefined;
  user.lastUsedAt = new Date().toISOString();
  runFirstLoginChannelCleanup(user);

  const token = createUserSession(res, user);
  store.save();

  res.json({
    token,
    user: store.sanitizeAuthUser(user),
  });
});

app.get('/api/auth/my-accounts', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  res.json({
    accounts: getOwnedEmailAccounts(user.email, user.id),
  });
});

app.post('/api/auth/create-subaccount', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;

  const { name, handle, avatarUrl } = req.body as {
    name?: string;
    handle?: string;
    avatarUrl?: string;
  };
  const cleanName = (name ?? '').trim().slice(0, 60);
  if (cleanName.length < 2) {
    res.status(400).json({ error: 'Please enter a channel/account name (at least 2 characters).' });
    return;
  }
  if (store.isNameTaken(cleanName)) {
    res.status(409).json({
      error:
        'This channel name is already taken. Change at least one letter, case, or spacing to make it unique.',
    });
    return;
  }

  let safeAvatar = '';
  if (typeof avatarUrl === 'string' && avatarUrl.trim()) {
    const validatedAvatar = sanitizeSafeUrl(avatarUrl);
    if (!validatedAvatar) {
      res.status(400).json({ error: 'Invalid profile photo URL.' });
      return;
    }
    safeAvatar = validatedAvatar;
  }

  let cleanHandle = (handle ?? '')
    .trim()
    .replace(/@+/g, '')
    .replace(/[^a-zA-Z0-9_]/g, '')
    .slice(0, 32);

  if (cleanHandle) {
    const conflict = store.db.users.find(
      (u) => u.handle.toLowerCase() === cleanHandle.toLowerCase()
    );
    if (conflict) {
      res.status(409).json({ error: 'That @handle is already taken. Please choose another.' });
      return;
    }
  } else {
    const base =
      cleanName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 24) || 'zetflix';
    cleanHandle = base;
    while (store.db.users.some((u) => u.handle.toLowerCase() === cleanHandle.toLowerCase())) {
      cleanHandle = `${base.slice(0, 20)}_${crypto.randomInt(100, 999)}`;
    }
  }

  const nowIso = new Date().toISOString();
  const subAccount: UserRecord = {
    id: `user_${crypto.randomBytes(8).toString('hex')}`,
    name: cleanName,
    handle: cleanHandle,
    email: user.email,
    passwordHash: user.passwordHash,
    avatarUrl: safeAvatar,
    bannerUrl: '',
    bio: '',
    createdAt: nowIso,
    lastUsedAt: nowIso,
    authProvider: user.authProvider,
    firebaseUid: user.firebaseUid,
    firstLoginCompleted: true,
    settings: {
      ...defaultSettings(),
      location: user.settings?.location || 'India',
      interfaceMode: user.settings?.interfaceMode || 'auto',
    },
  };

  store.db.users.push(subAccount);
  const currentToken = extractSessionToken(req);
  if (currentToken) {
    const currentHash = hashSessionToken(currentToken);
    store.db.sessions = store.db.sessions.filter((s) => s.tokenHash !== currentHash);
  }
  const token = createUserSession(res, subAccount);
  store.save();

  res.status(201).json({
    token,
    user: store.sanitizeAuthUser(subAccount),
    accounts: getOwnedEmailAccounts(subAccount.email, subAccount.id),
  });
});

app.post('/api/auth/switch-my-account', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;

  const { accountId } = req.body as { accountId?: string };
  if (!accountId || typeof accountId !== 'string') {
    res.status(400).json({ error: 'Target account ID is required.' });
    return;
  }

  const target = store.db.users.find((u) => u.id === accountId && !u.isSystemChannel);
  if (!target || target.email.toLowerCase() !== user.email.toLowerCase()) {
    res.status(403).json({
      error:
        'Access denied. You can only view and switch between accounts belonging to your own Gmail.',
    });
    return;
  }

  target.lastUsedAt = new Date().toISOString();
  const currentToken = extractSessionToken(req);
  if (currentToken) {
    const currentHash = hashSessionToken(currentToken);
    store.db.sessions = store.db.sessions.filter((s) => s.tokenHash !== currentHash);
  }
  const token = createUserSession(res, target);
  store.save();

  res.json({
    token,
    user: store.sanitizeAuthUser(target),
    accounts: getOwnedEmailAccounts(target.email, target.id),
  });
});

app.post('/api/auth/logout', (req, res) => {
  const token = extractSessionToken(req);
  if (token) {
    const tokenHash = hashSessionToken(token);
    store.db.sessions = store.db.sessions.filter((s) => s.tokenHash !== tokenHash);
    store.save();
  }
  clearSessionCookie(res);
  clearLegacyLockCookie(res);
  res.json({ ok: true });
});

app.put('/api/account/profile', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { name, handle, bio, avatarUrl, bannerUrl } = req.body as Partial<UserRecord>;

  if (typeof name === 'string' && name.trim()) {
    const cleanName = name.trim().slice(0, 60);
    if (store.isNameTaken(cleanName, user.id)) {
      res.status(409).json({
        error:
          'This channel name is already taken. Change at least one letter, case, or spacing to make it unique.',
      });
      return;
    }
    user.name = cleanName;
  }
  if (typeof handle === 'string' && handle.trim()) {
    const cleanHandle = handle.trim().replace(/@+/g, '').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 32);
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
    const words = bio.trim() ? bio.trim().split(/\s+/).filter(Boolean) : [];
    if (words.length > 5000) {
      res.status(400).json({ error: 'Channel bio cannot exceed 5,000 words.' });
      return;
    }
    user.bio = bio.trim() ? bio.slice(0, 60000) : '';
  }
  if (typeof avatarUrl === 'string') {
    if (!avatarUrl.trim()) {
      user.avatarUrl = '';
    } else {
      const safe = sanitizeSafeUrl(avatarUrl);
      if (!safe) {
        res.status(400).json({ error: 'Invalid avatar URL.' });
        return;
      }
      user.avatarUrl = safe;
    }
  }
  if (typeof bannerUrl === 'string') {
    if (!bannerUrl.trim()) {
      user.bannerUrl = '';
    } else {
      const safe = sanitizeSafeUrl(bannerUrl);
      if (!safe) {
        res.status(400).json({ error: 'Invalid banner URL.' });
        return;
      }
      user.bannerUrl = safe;
    }
  }

  store.save();
  res.json({ user: store.sanitizeAuthUser(user) });
});

app.get('/api/account/check-name', (req, res) => {
  const user = getAuthUser(req);
  const raw = String(req.query.name ?? '').trim();
  const forNew = String(req.query.forNew ?? '') === '1';
  if (!raw) {
    res.json({ available: false, name: '' });
    return;
  }
  const isTaken = store.isNameTaken(raw, forNew ? undefined : user?.id);
  res.json({
    name: raw,
    available: !isTaken,
    error: isTaken
      ? 'This channel name is already taken. Change at least one letter, case, or spacing to make it unique.'
      : null,
  });
});

app.get('/api/account/holder-suggestions', (req, res) => {
  const name = String(req.query.name ?? '').trim();
  const suggestions = store.generateHolderSuggestions(name || 'creator');
  res.json({ suggestions });
});

app.put('/api/account/settings', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  store.normalizeUserMembership(user);

  const incoming = req.body as Partial<UserSettings> & { membershipDurationDays?: number };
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

  let membershipDatesPatch: {
    membershipStartedAt?: string;
    membershipExpiresAt?: string;
  } = {};

  if (requestedMembership === 'none') {
    membershipDatesPatch = {
      membershipStartedAt: undefined,
      membershipExpiresAt: undefined,
    };
  } else if (
    incoming.membershipPlan &&
    incoming.membershipPlan !== 'none' &&
    (incoming.membershipPlan !== user.settings.membershipPlan ||
      typeof incoming.membershipDurationDays === 'number' ||
      !user.settings.membershipExpiresAt)
  ) {
    const rawDays =
      typeof incoming.membershipDurationDays === 'number' &&
      Number.isFinite(incoming.membershipDurationDays)
        ? Math.max(1, Math.min(365, Math.round(incoming.membershipDurationDays)))
        : 30;
    const nowMs = Date.now();
    membershipDatesPatch = {
      membershipStartedAt: new Date(nowMs).toISOString(),
      membershipExpiresAt: new Date(nowMs + rawDays * 24 * 60 * 60 * 1000).toISOString(),
    };
  }

  user.settings = {
    ...defaultSettings(),
    ...user.settings,
    ...(typeof incoming.autoplay === 'boolean' ? { autoplay: incoming.autoplay } : {}),
    ...(requestedQuality
      ? { defaultQuality: requestedQuality }
      : requestedMembership === 'none' && user.settings.defaultQuality === '1080p 60 Prime HD'
        ? { defaultQuality: 'Auto' }
        : {}),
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
    ...membershipDatesPatch,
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
  if (user.settings.membershipPlan === 'none') {
    delete user.settings.membershipStartedAt;
    delete user.settings.membershipExpiresAt;
    delete user.settings.membershipAutoPayPendingApproval;
  }
  store.save();
  res.json({ user: store.sanitizeAuthUser(user) });
});

const ZETFLIX_MERCHANT_PAYOUT_PHONE = '+91 8149294146';
const PLAN_PRICE_INR: Record<'student' | 'individual' | 'family', number> = {
  student: 79,
  individual: 129,
  family: 189,
};

app.post('/api/account/membership/checkout', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  store.normalizeUserMembership(user);

  const { plan, billingMode, durationDays, upiRef } = req.body as {
    plan?: 'individual' | 'family' | 'student';
    billingMode?: 'one_time' | 'autopay';
    durationDays?: number;
    upiRef?: string;
  };

  if (!plan || !['individual', 'family', 'student'].includes(plan)) {
    res.status(400).json({ error: 'Please select a valid subscription plan.' });
    return;
  }

  const cleanBillingMode: 'one_time' | 'autopay' =
    billingMode === 'autopay' ? 'autopay' : 'one_time';
  const days =
    typeof durationDays === 'number' && Number.isFinite(durationDays)
      ? Math.max(1, Math.min(365, Math.round(durationDays)))
      : 30;

  const isUpgrade =
    user.settings.membershipPlan !== 'none' && user.settings.membershipPlan !== plan;
  const durationMultiplier =
    cleanBillingMode === 'autopay'
      ? 1
      : days === 7
        ? 0.35
        : days === 90
          ? 3
          : days === 365
            ? 10
            : days / 30;
  const amountInr = Math.max(1, Math.round(PLAN_PRICE_INR[plan] * durationMultiplier));
  const nowMs = Date.now();
  const cleanRef =
    (upiRef ?? '').trim().slice(0, 64) ||
    `UPI_${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

  user.settings = {
    ...defaultSettings(),
    ...user.settings,
    membershipPlan: plan,
    membershipBillingMode: cleanBillingMode,
    membershipStartedAt: new Date(nowMs).toISOString(),
    membershipExpiresAt: new Date(nowMs + days * 24 * 60 * 60 * 1000).toISOString(),
    membershipAutoPayPendingApproval: false,
    membershipLastPaymentRef: cleanRef,
    membershipLastAmountInr: amountInr,
    defaultQuality: '1080p 60 Prime HD',
  };

  const payment = {
    id: `pay_${crypto.randomBytes(6).toString('hex')}`,
    userId: user.id,
    userEmail: user.email,
    plan,
    billingMode: cleanBillingMode,
    amountInr,
    payoutPhone: ZETFLIX_MERCHANT_PAYOUT_PHONE,
    upiRef: cleanRef,
    kind: (isUpgrade ? 'upgrade' : 'initial') as 'initial' | 'upgrade',
    createdAt: new Date(nowMs).toISOString(),
  };

  if (!Array.isArray(store.db.membershipPayments)) {
    store.db.membershipPayments = [];
  }
  store.db.membershipPayments.unshift(payment);
  store.save();

  res.json({
    user: store.sanitizeAuthUser(user),
    payment,
    payoutPhone: ZETFLIX_MERCHANT_PAYOUT_PHONE,
  });
});

app.post('/api/account/membership/request-renewal-notice', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  store.normalizeUserMembership(user);

  if (user.settings.membershipPlan === 'none') {
    res.status(400).json({ error: 'No active subscription to renew.' });
    return;
  }

  user.settings.membershipBillingMode = 'autopay';
  user.settings.membershipAutoPayPendingApproval = true;
  store.save();
  res.json({ user: store.sanitizeAuthUser(user) });
});

app.post('/api/account/membership/respond-renewal', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  store.normalizeUserMembership(user);

  const { approve, upiRef } = req.body as { approve?: boolean; upiRef?: string };
  const activePlan = user.settings.membershipPlan;
  if (activePlan === 'none') {
    res.status(400).json({ error: 'Subscription has already expired.' });
    return;
  }

  if (!approve) {
    // Explicit user declined deduction -> disable Auto-Pay without charging
    user.settings.membershipBillingMode = 'one_time';
    user.settings.membershipAutoPayPendingApproval = false;
    store.save();
    res.json({
      approved: false,
      user: store.sanitizeAuthUser(user),
    });
    return;
  }

  const amountInr = PLAN_PRICE_INR[activePlan];
  const baseMs = Math.max(
    Date.now(),
    user.settings.membershipExpiresAt
      ? new Date(user.settings.membershipExpiresAt).getTime()
      : Date.now()
  );
  const cleanRef =
    (upiRef ?? '').trim().slice(0, 64) ||
    `AUTOPAY_${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

  user.settings.membershipBillingMode = 'autopay';
  user.settings.membershipExpiresAt = new Date(
    baseMs + 30 * 24 * 60 * 60 * 1000
  ).toISOString();
  user.settings.membershipAutoPayPendingApproval = false;
  user.settings.membershipLastPaymentRef = cleanRef;
  user.settings.membershipLastAmountInr = amountInr;

  const payment = {
    id: `pay_${crypto.randomBytes(6).toString('hex')}`,
    userId: user.id,
    userEmail: user.email,
    plan: activePlan,
    billingMode: 'autopay' as const,
    amountInr,
    payoutPhone: ZETFLIX_MERCHANT_PAYOUT_PHONE,
    upiRef: cleanRef,
    kind: 'renewal_approved' as const,
    createdAt: new Date().toISOString(),
  };

  if (!Array.isArray(store.db.membershipPayments)) {
    store.db.membershipPayments = [];
  }
  store.db.membershipPayments.unshift(payment);
  store.save();

  res.json({
    approved: true,
    payment,
    payoutPhone: ZETFLIX_MERCHANT_PAYOUT_PHONE,
    user: store.sanitizeAuthUser(user),
  });
});

app.put('/api/account/password', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { currentPassword, newPassword } = req.body as Record<string, string>;
  if (user.passwordHash && !verifyPassword(currentPassword ?? '', user.passwordHash)) {
    res.status(400).json({ error: 'Current password is incorrect.' });
    return;
  }
  if (!newPassword || !isStrongPassword(newPassword)) {
    res.status(400).json({
      error: 'New password must be at least 8 characters and include both letters and numbers.',
    });
    return;
  }
  user.passwordHash = hashPassword(newPassword);
  store.save();
  res.json({ ok: true });
});

const ADMIN_OWNER_EMAIL = (process.env.ADMIN_EMAIL || 'surajsharma90046@gmail.com')
  .trim()
  .toLowerCase();

function isAdminOwnerEmail(email?: string): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === ADMIN_OWNER_EMAIL;
}

function executePayoutBatchDistribution(params: {
  initiatedFrom: 'admin' | 'studio';
  googlePayAuthRef: string;
  creatorIds?: string[];
  authorizedByEmail: string;
}): { ok: true; batch: PayoutBatchRecord } | { ok: false; status: number; error: string } {
  const cleanRef = (params.googlePayAuthRef || '').trim().slice(0, 80);
  if (cleanRef.length < 6) {
    return {
      ok: false,
      status: 400,
      error: 'Enter a valid Google Pay UPI Ref / Authorization ID (minimum 6 characters).',
    };
  }

  const batches = store.db.payoutBatches || [];
  if (batches.some((b) => b.googlePayAuthRef.toLowerCase() === cleanRef.toLowerCase())) {
    return {
      ok: false,
      status: 409,
      error: 'This Google Pay authorization reference has already been used for a payout batch.',
    };
  }

  const summary = store.getAllCreatorsEarningsSummary();
  const filterSet =
    Array.isArray(params.creatorIds) && params.creatorIds.length > 0
      ? new Set(params.creatorIds.map((id) => String(id)))
      : null;

  const eligible = summary.creatorsEarnings.filter(
    (c) => c.netPayableInr > 0 && (!filterSet || filterSet.has(c.creatorId))
  );

  if (eligible.length === 0) {
    return {
      ok: false,
      status: 400,
      error: 'No creators currently have unpaid location-calculated earnings to distribute.',
    };
  }

  const totalAmountInr = Number(
    eligible.reduce((sum, c) => sum + c.netPayableInr, 0).toFixed(2)
  );
  if (totalAmountInr <= 0) {
    return {
      ok: false,
      status: 400,
      error: 'Calculated total payout must be greater than ₹0.',
    };
  }

  const distributions: PayoutDistributionItem[] = eligible.map((c) => ({
    creatorId: c.creatorId,
    creatorName: c.creatorName,
    creatorHandle: c.creatorHandle,
    creatorEmail: c.creatorEmail,
    primaryLocation: c.primaryLocation,
    eligibleViews: c.eligibleViews,
    amountInr: c.netPayableInr,
    bankName: c.hasBankAccount ? c.bankName : 'Pending Bank Account',
    bankAccountMasked: c.hasBankAccount ? c.bankAccountMasked : 'Not Linked',
    ifscCode: c.hasBankAccount ? c.ifscCode : '',
    accountHolderName: c.hasBankAccount ? c.accountHolderName : '',
    status: c.hasBankAccount ? 'distributed' : 'pending_bank_details',
  }));

  const payConfig = store.getPaymentConfig();
  const batch: PayoutBatchRecord = {
    id: `paybatch_${crypto.randomBytes(6).toString('hex')}`,
    initiatedFrom: params.initiatedFrom,
    totalAmountInr,
    creatorCount: distributions.length,
    googlePayAuthRef: cleanRef,
    googlePayAuthorizedBy: params.authorizedByEmail,
    authorizerUpiId: payConfig.upiId || 'zetflix@okaxis',
    status: 'authorized_and_distributed',
    createdAt: new Date().toISOString(),
    distributions,
  };

  if (!Array.isArray(store.db.payoutBatches)) {
    store.db.payoutBatches = [];
  }
  store.db.payoutBatches.unshift(batch);

  for (const dist of distributions) {
    const notif = store.addNotification({
      userId: dist.creatorId,
      kind: 'system',
      title:
        dist.status === 'distributed'
          ? `Salary Payout Sent: ₹${dist.amountInr.toFixed(2)}`
          : `Salary Payout Authorized: ₹${dist.amountInr.toFixed(2)}`,
      message:
        dist.status === 'distributed'
          ? `ZetFlix authorized ₹${dist.amountInr.toFixed(2)} via Google Pay (Ref: ${cleanRef}) for ${dist.eligibleViews.toLocaleString()} location-verified views and distributed funds to ${dist.bankName} (${dist.bankAccountMasked}).`
          : `ZetFlix authorized ₹${dist.amountInr.toFixed(2)} via Google Pay (Ref: ${cleanRef}). Add your Bank Account details in ZetFlix Studio -> Earn to release the transfer.`,
    });
    broadcastToUser(dist.creatorId, 'notification:new', notif);
  }

  store.save();
  broadcastGlobal('payout:processed', {
    batchId: batch.id,
    totalAmountInr: batch.totalAmountInr,
    creatorCount: batch.creatorCount,
  });

  return { ok: true, batch };
}

app.put('/api/account/bank-details', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { accountHolderName, bankName, accountNumber, ifscCode, upiId } = req.body as Record<
    string,
    string
  >;

  const cleanHolder = (accountHolderName ?? '').trim().slice(0, 80);
  const cleanBank = (bankName ?? '').trim().slice(0, 80);
  const cleanAccount = (accountNumber ?? '').replace(/\s+/g, '');
  const cleanIfsc = (ifscCode ?? '').trim().toUpperCase();
  const cleanUpi = (upiId ?? '').trim().slice(0, 80);

  if (cleanHolder.length < 2) {
    res.status(400).json({ error: 'Account holder name is required.' });
    return;
  }
  if (cleanBank.length < 2) {
    res.status(400).json({ error: 'Bank name is required.' });
    return;
  }
  if (!/^\d{6,20}$/.test(cleanAccount)) {
    res.status(400).json({ error: 'Account number must be 6 to 20 digits.' });
    return;
  }
  if (!/^[A-Z0-9]{6,15}$/.test(cleanIfsc)) {
    res.status(400).json({ error: 'Enter a valid 6–15 character alphanumeric IFSC / Routing code.' });
    return;
  }

  const updatedAt = new Date().toISOString();
  user.bankAccount = {
    accountHolderName: cleanHolder,
    bankName: cleanBank,
    accountNumber: cleanAccount,
    ifscCode: cleanIfsc,
    ...(cleanUpi ? { upiId: cleanUpi } : {}),
    updatedAt,
  };

  // Automatically settle any previously authorized payouts awaiting bank details
  const masked = store.maskAccountNumber(cleanAccount);
  let settledTotal = 0;
  for (const batch of store.db.payoutBatches || []) {
    for (const d of batch.distributions) {
      if (d.creatorId === user.id && d.status === 'pending_bank_details') {
        d.status = 'distributed';
        d.bankName = cleanBank;
        d.bankAccountMasked = masked;
        d.ifscCode = cleanIfsc;
        settledTotal += d.amountInr;
      }
    }
  }
  if (settledTotal > 0) {
    const notif = store.addNotification({
      userId: user.id,
      kind: 'system',
      title: `Pending Salary Released: ₹${settledTotal.toFixed(2)}`,
      message: `Your bank account (${cleanBank} · ${masked}) was saved and ₹${settledTotal.toFixed(2)} in authorized payouts has been marked distributed.`,
    });
    broadcastToUser(user.id, 'notification:new', notif);
  }

  store.save();
  res.json({
    ok: true,
    bankAccount: {
      accountHolderName: cleanHolder,
      bankName: cleanBank,
      accountNumberMasked: masked,
      ifscCode: cleanIfsc,
      ...(cleanUpi ? { upiId: cleanUpi } : {}),
      updatedAt,
    },
  });
});

app.get('/api/studio/earnings', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;

  const myEarnings = store.calculateCreatorEarnings(user);
  const myPayoutHistory = (store.db.payoutBatches || [])
    .flatMap((b) =>
      b.distributions
        .filter((d) => d.creatorId === user.id)
        .map((d) => ({
          batchId: b.id,
          amountInr: d.amountInr,
          status: d.status,
          googlePayAuthRef: b.googlePayAuthRef,
          bankAccountMasked: d.bankAccountMasked,
          bankName: d.bankName,
          createdAt: b.createdAt,
        }))
    )
    .slice(0, 30);
  const adminOwner = isAdminOwnerEmail(user.email);

  res.json({
    myEarnings,
    myPayoutHistory,
    locationRpmRates: store.getLocationRpmRates(),
    isAdminOwner: adminOwner,
    paymentConfig: store.getPaymentConfig(),
    adminPayroll: adminOwner ? store.getAllCreatorsEarningsSummary() : null,
  });
});

app.post('/api/studio/payouts/distribute', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  if (!isAdminOwnerEmail(user.email)) {
    res.status(403).json({ error: 'Only the ZetFlix platform admin can distribute creator salaries.' });
    return;
  }
  const { googlePayAuthRef, creatorIds } = req.body as {
    googlePayAuthRef?: string;
    creatorIds?: string[];
  };
  const result = executePayoutBatchDistribution({
    initiatedFrom: 'studio',
    googlePayAuthRef: googlePayAuthRef || '',
    creatorIds,
    authorizedByEmail: user.email,
  });
  if (result.ok === false) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.status(201).json({ ok: true, batch: result.batch });
});

app.post('/api/admin/payouts/process', (req, res) => {
  const { googlePayAuthRef, creatorIds } = req.body as {
    googlePayAuthRef?: string;
    creatorIds?: string[];
  };
  const currentUser = getAuthUser(req);
  const result = executePayoutBatchDistribution({
    initiatedFrom: 'admin',
    googlePayAuthRef: googlePayAuthRef || '',
    creatorIds,
    authorizedByEmail: currentUser?.email || ADMIN_OWNER_EMAIL,
  });
  if (result.ok === false) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.status(201).json({ ok: true, batch: result.batch });
});

// ============================================================================
// PAYMENT CONFIG & ADMIN MEMBERSHIP SUBMISSIONS ROUTES
// ============================================================================
app.get('/api/payment-config', (_req, res) => {
  res.json({ config: store.getPaymentConfig() });
});

app.post('/api/payment-config', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { recipientName, upiId, phoneNumber, qrCodeUrl } = req.body as Partial<{
    recipientName: string;
    upiId: string;
    phoneNumber: string;
    qrCodeUrl: string;
  }>;

  const patch: Record<string, string> = {};
  if (typeof recipientName === 'string' && recipientName.trim()) patch.recipientName = recipientName.trim();
  if (typeof upiId === 'string' && upiId.trim()) patch.upiId = upiId.trim();
  if (typeof phoneNumber === 'string' && phoneNumber.trim()) patch.phoneNumber = phoneNumber.trim();
  if (typeof qrCodeUrl === 'string' && qrCodeUrl.trim()) patch.qrCodeUrl = qrCodeUrl.trim();

  const updated = store.setPaymentConfig(patch);
  broadcastGlobal('payment_config:updated', updated);
  res.json({ config: updated });
});

app.post('/api/membership/submit-payment', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { plan, billingMode, durationDays, upiRef, screenshotUrl } = req.body as {
    plan?: 'individual' | 'family' | 'student';
    billingMode?: 'one_time' | 'autopay';
    durationDays?: number;
    upiRef?: string;
    screenshotUrl?: string;
  };

  const cleanPlan = plan && ['individual', 'family', 'student'].includes(plan) ? plan : 'individual';
  const cleanUpiRef = (upiRef ?? '').trim();
  const safeScreenshot = screenshotUrl ? sanitizeSafeUrl(screenshotUrl) : null;
  if (!safeScreenshot) {
    res.status(400).json({ error: 'Please upload your payment screenshot for verification.' });
    return;
  }

  const days =
    typeof durationDays === 'number' && Number.isFinite(durationDays)
      ? Math.max(1, Math.min(365, Math.round(durationDays)))
      : 30;

  const durationMultiplier =
    billingMode === 'autopay'
      ? 1
      : days === 7
        ? 0.35
        : days === 90
          ? 3
          : days === 365
            ? 10
            : days / 30;
  const amountInr = Math.max(1, Math.round(PLAN_PRICE_INR[cleanPlan] * durationMultiplier));

  if (!Array.isArray(store.db.membershipRequests)) {
    store.db.membershipRequests = [];
  }

  const newRequest = {
    id: `mreq_${crypto.randomBytes(6).toString('hex')}`,
    userId: user.id,
    userName: user.name,
    userHandle: user.handle,
    userEmail: user.email,
    userAvatar: user.avatarUrl,
    plan: cleanPlan,
    billingMode: billingMode === 'autopay' ? ('autopay' as const) : ('one_time' as const),
    amountInr,
    durationDays: days,
    upiRef: cleanUpiRef || undefined,
    screenshotUrl: safeScreenshot,
    status: 'pending' as const,
    createdAt: new Date().toISOString(),
  };

  store.db.membershipRequests.unshift(newRequest);
  store.save();

  broadcastGlobal('membership:submitted', newRequest);
  res.status(201).json({ ok: true, request: newRequest });
});

app.get('/api/admin/membership-requests', (_req, res) => {
  res.json({ requests: store.db.membershipRequests || [] });
});

app.post('/api/admin/payment-config', (req, res) => {
  const { recipientName, upiId, phoneNumber, qrCodeUrl } = req.body as Partial<{
    recipientName: string;
    upiId: string;
    phoneNumber: string;
    qrCodeUrl: string;
  }>;

  const patch: Record<string, string> = {};
  if (typeof recipientName === 'string' && recipientName.trim()) patch.recipientName = recipientName.trim();
  if (typeof upiId === 'string' && upiId.trim()) patch.upiId = upiId.trim();
  if (typeof phoneNumber === 'string' && phoneNumber.trim()) patch.phoneNumber = phoneNumber.trim();
  if (typeof qrCodeUrl === 'string' && qrCodeUrl.trim()) patch.qrCodeUrl = qrCodeUrl.trim();

  const updated = store.setPaymentConfig(patch);
  broadcastGlobal('payment_config:updated', updated);
  res.json({ config: updated });
});

app.post('/api/admin/upload', (req, res) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'No file attached.' });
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

app.post('/api/admin/membership-requests/:id/review', (req, res) => {
  const { action, adminNotes } = req.body as { action?: 'approve' | 'reject'; adminNotes?: string };
  if (!action || !['approve', 'reject'].includes(action)) {
    res.status(400).json({ error: 'Action must be approve or reject.' });
    return;
  }

  if (!Array.isArray(store.db.membershipRequests)) {
    store.db.membershipRequests = [];
  }
  const targetReq = store.db.membershipRequests.find((r) => r.id === req.params.id);
  if (!targetReq) {
    res.status(404).json({ error: 'Membership request not found.' });
    return;
  }

  const nowIso = new Date().toISOString();
  targetReq.reviewedAt = nowIso;
  targetReq.adminNotes = adminNotes?.trim() || undefined;

  if (action === 'approve') {
    targetReq.status = 'approved';
    const targetUser = store.db.users.find((u) => u.id === targetReq.userId);
    if (targetUser) {
      const nowMs = Date.now();
      targetUser.settings = {
        ...defaultSettings(),
        ...targetUser.settings,
        membershipPlan: targetReq.plan,
        membershipBillingMode: targetReq.billingMode,
        membershipStartedAt: new Date(nowMs).toISOString(),
        membershipExpiresAt: new Date(nowMs + (targetReq.durationDays || 30) * 86400000).toISOString(),
        membershipAutoPayPendingApproval: false,
        membershipLastPaymentRef: targetReq.upiRef || targetReq.id,
        membershipLastAmountInr: targetReq.amountInr,
        defaultQuality: '1080p 60 Prime HD',
      };

      if (!Array.isArray(store.db.membershipPayments)) {
        store.db.membershipPayments = [];
      }
      store.db.membershipPayments.unshift({
        id: `pay_${crypto.randomBytes(6).toString('hex')}`,
        userId: targetUser.id,
        userEmail: targetUser.email,
        plan: targetReq.plan,
        billingMode: targetReq.billingMode,
        amountInr: targetReq.amountInr,
        payoutPhone: store.getPaymentConfig().phoneNumber,
        upiRef: targetReq.upiRef || targetReq.id,
        kind: 'initial',
        createdAt: nowIso,
      });

      const approvedNotif = store.addNotification({
        userId: targetUser.id,
        kind: 'membership_approved',
        title: 'Blue Tick & Membership Approved!',
        message: `Your payment screenshot (₹${targetReq.amountInr} · ${targetReq.plan}) has been verified and approved! Verified Blue Tick badge and all membership features are now active.`,
      });
      broadcastToUser(targetUser.id, 'notification:new', approvedNotif);
    }
  } else {
    targetReq.status = 'rejected';
    const rejectedNotif = store.addNotification({
      userId: targetReq.userId,
      kind: 'membership_rejected',
      title: 'Payment Screenshot Not Verified',
      message: `Your payment screenshot for ${targetReq.plan} (₹${targetReq.amountInr}) could not be verified${adminNotes ? `: ${adminNotes}` : '. Please upload a clear payment screenshot showing the completed ₹ amount.'}`,
    });
    broadcastToUser(targetReq.userId, 'notification:new', rejectedNotif);
  }

  store.save();
  broadcastGlobal('membership:reviewed', { id: targetReq.id, status: targetReq.status });
  res.json({ ok: true, request: targetReq });
});

app.get('/api/admin/overview', (_req, res) => {
  const creators = store.db.users
    .filter((u) => !u.isSystemChannel)
    .map((u) => {
      const userVideos = store.db.videos.filter((v) => v.channelId === u.id);
      const userShorts = userVideos.filter((v) => v.isShort);
      const subscriberCount = store.getSubscriberCount(u.id);
      return {
        id: u.id,
        name: u.name,
        handle: (u.handle || '').replace(/@+/g, ''),
        email: u.email,
        avatarUrl: u.avatarUrl,
        bio: u.bio,
        createdAt: u.createdAt,
        subscriberCount,
        isVerified: store.isUserVerified(u),
        membershipPlan: u.settings?.membershipPlan ?? 'none',
        videoCount: userVideos.filter((v) => !v.isShort).length,
        shortCount: userShorts.length,
        totalViews: userVideos.reduce((sum, v) => sum + v.views, 0),
      };
    })
    .sort((a, b) => b.subscriberCount - a.subscriberCount || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const videos = store.db.videos
    .map((v) => enrichVideo(v, null))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const streams = store.db.streams
    .map((st) => enrichStream(st, null))
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());

  res.json({
    creators,
    videos,
    streams,
    paymentConfig: store.getPaymentConfig(),
    requests: store.db.membershipRequests || [],
    recentNotifications: (store.db.notifications || []).filter((n) => n.kind === 'system').slice(0, 50),
    payoutSummary: store.getAllCreatorsEarningsSummary(),
  });
});

app.post('/api/admin/notifications/send', (req, res) => {
  const { targetMode, userIds, milestoneThreshold, title, message } = req.body as {
    targetMode?: 'single' | 'selected' | 'milestone' | 'all';
    userIds?: string[];
    milestoneThreshold?: number;
    title?: string;
    message?: string;
  };

  const cleanTitle = (title ?? '').trim();
  const cleanMessage = (message ?? '').trim();
  if (!cleanTitle || !cleanMessage) {
    res.status(400).json({ error: 'Notification title and message are required.' });
    return;
  }

  const realCreators = store.db.users.filter((u) => !u.isSystemChannel);
  let recipients: UserRecord[] = [];

  if (targetMode === 'all') {
    recipients = realCreators;
  } else if (targetMode === 'milestone') {
    const threshold = typeof milestoneThreshold === 'number' && milestoneThreshold > 0 ? milestoneThreshold : 0;
    recipients = realCreators.filter((u) => store.getSubscriberCount(u.id) >= threshold);
  } else {
    const idSet = new Set(Array.isArray(userIds) ? userIds : []);
    recipients = realCreators.filter((u) => idSet.has(u.id));
  }

  if (recipients.length === 0) {
    res.status(400).json({ error: 'No matching creators found for this target.' });
    return;
  }

  const createdRecords = recipients.map((u) => {
    const record = store.addNotification({
      userId: u.id,
      kind: 'system',
      title: cleanTitle,
      message: cleanMessage,
    });
    broadcastToUser(u.id, 'notification:new', record);
    return {
      userId: u.id,
      userName: u.name,
      userHandle: (u.handle || '').replace(/@+/g, ''),
      notificationId: record.id,
    };
  });

  res.status(201).json({
    ok: true,
    sentCount: createdRecords.length,
    recipients: createdRecords,
  });
});

app.delete('/api/admin/videos/:id', (req, res) => {
  const idx = store.db.videos.findIndex((v) => v.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Video not found.' });
    return;
  }
  const [removed] = store.db.videos.splice(idx, 1);
  store.db.comments = store.db.comments.filter(
    (c) => !(c.targetType === 'video' && c.targetId === removed.id)
  );
  store.db.history = store.db.history.filter((h) => h.videoId !== removed.id);
  store.save();
  res.json({ ok: true, id: removed.id });
});

app.post('/api/admin/videos/:id/copyright', (req, res) => {
  const { copyrightStatus } = req.body as { copyrightStatus?: 'passed' | 'copyrighted' };
  const video = store.db.videos.find((v) => v.id === req.params.id);
  if (!video) {
    res.status(404).json({ error: 'Video not found.' });
    return;
  }
  const status = copyrightStatus === 'copyrighted' ? 'copyrighted' : 'passed';
  const monetizationEnabled = status === 'passed';
  video.copyrightStatus = status;
  video.copyrightDetails = {
    visualMatchPercent: video.copyrightDetails?.visualMatchPercent ?? (status === 'copyrighted' ? 85 : 0),
    audioMatchPercent: video.copyrightDetails?.audioMatchPercent ?? (status === 'copyrighted' ? 85 : 0),
    overallMatchPercent: video.copyrightDetails?.overallMatchPercent ?? (status === 'copyrighted' ? 85 : 0),
    matchedVideoId: video.copyrightDetails?.matchedVideoId,
    matchedVideoTitle: video.copyrightDetails?.matchedVideoTitle,
    matchedChannelName: video.copyrightDetails?.matchedChannelName,
    songMatched: video.copyrightDetails?.songMatched ?? false,
    monetizationEnabled,
    checkedAt: new Date().toISOString(),
  };

  const notif = store.addNotification({
    userId: video.channelId,
    kind: status === 'copyrighted' ? 'copyright_alert' : 'system',
    title:
      status === 'copyrighted'
        ? 'Copyright Claim Applied by Admin'
        : 'Copyright Cleared · Monetization Active',
    message:
      status === 'copyrighted'
        ? `Admin flagged "${video.title}" for copyright. Monetization is disabled.`
        : `Admin cleared copyright on "${video.title}". Monetization is now enabled.`,
    targetVideoId: video.id,
  });
  broadcastToUser(video.channelId, 'notification:new', notif);
  store.save();

  broadcastGlobal('video:copyright_updated', {
    videoId: video.id,
    copyrightStatus: video.copyrightStatus,
    copyrightDetails: video.copyrightDetails,
  });
  res.json({ ok: true, video: enrichVideo(video, null) });
});

app.get('/api/notifications', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const notifs = (store.db.notifications || []).filter((n) => n.userId === user.id);
  res.json({ notifications: notifs });
});

app.post('/api/notifications/:id/read', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const notif = (store.db.notifications || []).find((n) => n.id === req.params.id && n.userId === user.id);
  if (notif) {
    notif.read = true;
    store.save();
  }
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
  const cleanVideoUrl = sanitizeSafeUrl(videoUrl);
  if (!cleanTitle || !cleanVideoUrl) {
    res.status(400).json({ error: 'Valid title and video URL/file are required.' });
    return;
  }
  const safePrimeUrl = primeVideoUrl ? sanitizeSafeUrl(primeVideoUrl) : null;

  const parsedTags = Array.isArray(tags)
    ? tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean)
    : typeof tags === 'string'
      ? tags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean)
      : [];

  const finalVisibility: VideoRecord['visibility'] =
    visibility === 'private' || visibility === 'unlisted' ? visibility : 'published';

  let resolvedThumbUrl = thumbnailUrl ? sanitizeSafeUrl(thumbnailUrl) ?? '' : '';
  if (!resolvedThumbUrl && cleanVideoUrl.startsWith('/uploads/')) {
    const filePart = path.basename(cleanVideoUrl);
    const stem = filePart.replace(/(_hd|_prime)?\.[^.]+$/, '');
    const autoThumbName = `${stem}_thumb.jpg`;
    const thumbFullPath = path.resolve(UPLOADS_DIR, autoThumbName);
    if (thumbFullPath.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(thumbFullPath)) {
      resolvedThumbUrl = `/uploads/${autoThumbName}`;
    }
  }

  const newVideo: VideoRecord = {
    id: `${isShort ? 'short' : 'vid'}_${crypto.randomBytes(6).toString('hex')}`,
    channelId: user.id,
    title: cleanTitle.slice(0, 140),
    description: (description ?? '').trim().slice(0, 2000),
    videoUrl: cleanVideoUrl,
    ...(safePrimeUrl ? { primeVideoUrl: safePrimeUrl } : {}),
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
    copyrightStatus: 'checking',
    createdAt: new Date().toISOString(),
  };

  store.db.videos.unshift(newVideo);
  store.save();

  // Run Fair 50% Video Similarity Copyright Check (~10 Seconds)
  setTimeout(() => {
    try {
      const liveVid = store.db.videos.find((v) => v.id === newVideo.id);
      if (!liveVid) return;
      const sim = store.checkCopyrightSimilarity(liveVid);
      const isClaimed = sim.overallMatchPercent > 50;
      liveVid.copyrightStatus = isClaimed ? 'copyrighted' : 'passed';
      liveVid.copyrightDetails = {
        visualMatchPercent: sim.visualMatchPercent,
        audioMatchPercent: sim.audioMatchPercent,
        overallMatchPercent: sim.overallMatchPercent,
        matchedVideoId: sim.matchedVideo?.id,
        matchedVideoTitle: sim.matchedVideo?.title,
        matchedChannelName: sim.matchedVideo
          ? store.db.users.find((u) => u.id === sim.matchedVideo?.channelId)?.name
          : undefined,
        songMatched: sim.songMatched,
        monetizationEnabled: sim.monetizationEnabled,
        checkedAt: new Date().toISOString(),
      };

      if (isClaimed) {
        store.addNotification({
          userId: liveVid.channelId,
          kind: 'copyright_alert',
          title: 'Copyright Claim Detected (~10s Check)',
          message: `Your video "${liveVid.title}" matches ${sim.overallMatchPercent}% content (exceeding 50%) with "${sim.matchedVideo?.title || 'an existing video'}". Monetization disabled.`,
          targetVideoId: liveVid.id,
        });
      }

      store.save();
      broadcastGlobal('video:copyright_updated', {
        videoId: liveVid.id,
        copyrightStatus: liveVid.copyrightStatus,
        copyrightDetails: liveVid.copyrightDetails,
      });
    } catch (err) {
      console.error('Copyright check error:', err);
    }
  }, 9000);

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
  const currentUser = getAuthUser(req);
  const video = store.db.videos.find((v) => v.id === req.params.id);
  if (!video || (video.visibility === 'private' && video.channelId !== currentUser?.id)) {
    res.status(404).json({ error: 'Video not found.' });
    return;
  }
  const bodyLoc =
    typeof req.body?.viewerLocation === 'string' ? req.body.viewerLocation.trim() : '';
  const cfCountry =
    typeof req.headers['cf-ipcountry'] === 'string' ? req.headers['cf-ipcountry'].trim() : '';
  const creator = store.db.users.find((u) => u.id === video.channelId);
  const rawLocation =
    bodyLoc || currentUser?.settings?.location || cfCountry || creator?.settings?.location || 'India';
  const { normalizedLocation } = store.getLocationRpmInr(rawLocation);

  video.views += 1;
  video.viewsByLocation = video.viewsByLocation ?? {};
  video.viewsByLocation[normalizedLocation] = (video.viewsByLocation[normalizedLocation] || 0) + 1;
  store.save();
  res.json({ views: video.views, location: normalizedLocation });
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
  const currentUser = getAuthUser(req);
  const video = store.db.videos.find((v) => v.id === req.params.id);
  if (!video || (video.visibility === 'private' && video.channelId !== currentUser?.id)) {
    res.status(404).json({ error: 'Video not found.' });
    return;
  }
  const items = store.db.comments
    .filter((c) => c.targetType === 'video' && c.targetId === req.params.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map((c) => {
      const author = store.db.users.find((u) => u.id === c.userId);
      return {
        ...c,
        userName: author?.name ?? 'User',
        userHandle: (author?.handle ?? 'user').replace(/@+/g, ''),
        userAvatar: author?.avatarUrl ?? '',
        userVerified: store.isUserVerified(author),
      };
    });
  res.json({ comments: items });
});

app.post('/api/videos/:id/comments', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const video = store.db.videos.find((v) => v.id === req.params.id);
  if (!video || (video.visibility === 'private' && video.channelId !== user.id)) {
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
      userVerified: store.isUserVerified(user),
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

  const safePostImage = finalType === 'image' && imageUrl ? sanitizeSafeUrl(imageUrl) ?? undefined : undefined;
  const newPost: PostRecord = {
    id: `post_${crypto.randomBytes(6).toString('hex')}`,
    channelId: user.id,
    postType: finalType,
    content: cleanContent.slice(0, 2000),
    imageUrl: safePostImage,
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
        userHandle: (author?.handle ?? 'user').replace(/@+/g, ''),
        userAvatar: author?.avatarUrl ?? '',
        userVerified: store.isUserVerified(author),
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
      userVerified: store.isUserVerified(user),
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

  const safeThumb =
    (thumbnailUrl ? sanitizeSafeUrl(thumbnailUrl) : null) ||
    user.bannerUrl ||
    '/api/artwork/thumb-coding';
  const stream: LiveStreamRecord = {
    id: `live_${crypto.randomBytes(6).toString('hex')}`,
    channelId: user.id,
    title: cleanTitle.slice(0, 140),
    description: (description ?? '').trim().slice(0, 1000),
    category: (category ?? 'Live').trim() || 'Live',
    thumbnailUrl: safeThumb,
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
  const safeRecordingUrl = recordingUrl ? sanitizeSafeUrl(recordingUrl) : null;
  if (publishVod && safeRecordingUrl) {
    const vod: VideoRecord = {
      id: `vid_${crypto.randomBytes(6).toString('hex')}`,
      channelId: user.id,
      title: `${stream.title} (Live Replay)`,
      description: stream.description || 'Recorded live broadcast on ZetFlix.',
      videoUrl: safeRecordingUrl,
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
    .slice(-100)
    .map((m) => {
      const author = store.db.users.find((u) => u.id === m.userId);
      return {
        ...m,
        userVerified: store.isUserVerified(author),
      };
    });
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
  const targetVideo = store.db.videos.find((v) => v.id === videoId);
  if (!targetVideo || (targetVideo.visibility === 'private' && targetVideo.channelId !== user.id)) {
    res.status(404).json({ error: 'Video not found.' });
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
// TRENDING & SEARCHABLE AUDIO TRACKS (/api/audio/trending & /api/audio/search)
// ============================================================================
interface AudioTrackPayload {
  id: string;
  title: string;
  artist: string;
  album?: string;
  genre?: string;
  durationSec: number;
  previewUrl: string;
  artworkUrl?: string;
  source: 'itunes' | 'creator';
}

const AUDIO_GENRE_QUERIES: Record<string, string> = {
  trending: 'top hits bollywood pop 2025',
  hindi: 'arijit singh hindi hits',
  pop: 'global pop dance hits',
  lofi: 'lofi chill beats instrumental',
  phonk: 'phonk bass drift electronic',
  hiphop: 'indian hip hop rap',
};

const audioTrendingCache = new Map<string, { expiresAt: number; tracks: AudioTrackPayload[] }>();
const AUDIO_CACHE_TTL_MS = 5 * 60 * 1000;

function parseDurationLabelToSec(raw: string): number {
  const parts = String(raw || '')
    .split(':')
    .map((p) => Number.parseInt(p, 10))
    .filter((n) => Number.isFinite(n) && n >= 0);
  if (parts.length === 2) return Math.max(5, parts[0] * 60 + parts[1]);
  if (parts.length === 3) return Math.max(5, parts[0] * 3600 + parts[1] * 60 + parts[2]);
  return 30;
}

function getCreatorAudioTracks(query?: string): AudioTrackPayload[] {
  const q = (query || '').trim().toLowerCase();
  const candidates = store.db.videos.filter((v) => v.visibility === 'published' && Boolean(v.videoUrl));
  const audioFocused = candidates.filter((v) => {
    const cat = v.category.toLowerCase();
    const text = `${v.title} ${v.category} ${v.tags.join(' ')}`.toLowerCase();
    return (
      cat.includes('music') ||
      cat.includes('audio') ||
      text.includes('phonk') ||
      text.includes('bass') ||
      text.includes('synth') ||
      text.includes('beat') ||
      text.includes('mix') ||
      text.includes('lo-fi') ||
      text.includes('lofi')
    );
  });
  const pool = audioFocused.length > 0 ? audioFocused : candidates.slice(0, 6);
  const filtered = q
    ? pool.filter((v) => {
        const ch = store.db.users.find((u) => u.id === v.channelId);
        const hay = `${v.title} ${v.category} ${v.tags.join(' ')} ${ch?.name || ''}`.toLowerCase();
        return q.split(/\s+/).some((tok) => tok && hay.includes(tok));
      })
    : pool;

  return filtered.slice(0, 8).map((v) => {
    const ch = store.db.users.find((u) => u.id === v.channelId);
    return {
      id: `creator_${v.id}`,
      title: v.title.replace(/#shorts/gi, '').trim() || v.title,
      artist: ch?.name || 'ZetFlix Creator',
      album: 'ZetFlix Creator Library',
      genre: v.category || 'Creator Audio',
      durationSec: Math.min(45, parseDurationLabelToSec(v.duration)),
      previewUrl: v.videoUrl,
      artworkUrl: v.thumbnailUrl || ch?.avatarUrl || undefined,
      source: 'creator',
    };
  });
}

async function fetchItunesAudioTracks(term: string, limit = 18): Promise<AudioTrackPayload[]> {
  const cleanTerm = term.trim().slice(0, 100);
  if (!cleanTerm) return [];

  const url = new URL('https://itunes.apple.com/search');
  url.searchParams.set('term', cleanTerm);
  url.searchParams.set('media', 'music');
  url.searchParams.set('entity', 'song');
  url.searchParams.set('limit', String(limit));
  url.searchParams.set('country', 'IN');

  const response = await fetch(url.toString(), {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(4500),
  });
  if (!response.ok) {
    throw new Error(`Audio upstream failed (${response.status})`);
  }
  const payload = (await response.json()) as {
    results?: Array<{
      trackId?: number;
      trackName?: string;
      artistName?: string;
      collectionName?: string;
      primaryGenreName?: string;
      previewUrl?: string;
      artworkUrl100?: string;
    }>;
  };
  const seen = new Set<string>();
  const tracks: AudioTrackPayload[] = [];
  for (const row of payload.results ?? []) {
    if (!row.trackId || !row.trackName || !row.previewUrl || !row.previewUrl.startsWith('https://')) {
      continue;
    }
    const id = `itunes_${row.trackId}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const artwork =
      typeof row.artworkUrl100 === 'string' && row.artworkUrl100.startsWith('https://')
        ? row.artworkUrl100.replace('100x100bb', '200x200bb')
        : undefined;
    tracks.push({
      id,
      title: row.trackName,
      artist: row.artistName || 'Unknown Artist',
      album: row.collectionName || undefined,
      genre: row.primaryGenreName || 'Music',
      durationSec: 30,
      previewUrl: row.previewUrl,
      artworkUrl: artwork,
      source: 'itunes',
    });
  }
  return tracks;
}

app.get('/api/audio/trending', async (req, res) => {
  const rawGenre = String(req.query.genre ?? 'trending')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 24);
  const genreKey = rawGenre && AUDIO_GENRE_QUERIES[rawGenre] ? rawGenre : 'trending';
  const creatorTracks = getCreatorAudioTracks(rawGenre === 'creator' ? '' : undefined);

  if (rawGenre === 'creator') {
    res.json({ genre: 'creator', tracks: creatorTracks });
    return;
  }

  const cached = audioTrendingCache.get(genreKey);
  if (cached && cached.expiresAt > Date.now() && cached.tracks.length > 0) {
    res.json({ genre: genreKey, tracks: cached.tracks });
    return;
  }

  try {
    const itunesTracks = await fetchItunesAudioTracks(AUDIO_GENRE_QUERIES[genreKey], 18);
    const combined = [...itunesTracks, ...creatorTracks.slice(0, 3)];
    if (combined.length > 0) {
      audioTrendingCache.set(genreKey, {
        expiresAt: Date.now() + AUDIO_CACHE_TTL_MS,
        tracks: combined,
      });
    }
    res.json({ genre: genreKey, tracks: combined });
  } catch {
    res.json({ genre: genreKey, tracks: creatorTracks });
  }
});

app.get('/api/audio/search', async (req, res) => {
  const rawQuery = String(req.query.q ?? '').trim().slice(0, 100);
  if (!rawQuery) {
    const cached = audioTrendingCache.get('trending');
    if (cached && cached.expiresAt > Date.now()) {
      res.json({ query: '', tracks: cached.tracks });
      return;
    }
    try {
      const tracks = await fetchItunesAudioTracks(AUDIO_GENRE_QUERIES.trending, 18);
      res.json({ query: '', tracks: [...tracks, ...getCreatorAudioTracks().slice(0, 3)] });
    } catch {
      res.json({ query: '', tracks: getCreatorAudioTracks() });
    }
    return;
  }

  const localMatches = getCreatorAudioTracks(rawQuery);
  try {
    const itunesMatches = await fetchItunesAudioTracks(rawQuery, 20);
    res.json({ query: rawQuery, tracks: [...itunesMatches, ...localMatches] });
  } catch {
    res.json({ query: rawQuery, tracks: localMatches });
  }
});

// ============================================================================
// VERIFIED MULTI-DEVICE APP BUILD DOWNLOADS (/downloads & /download/:filename)
// ============================================================================
interface VerifiedBuildDescriptor {
  id: string;
  platform: string;
  title: string;
  filename: string;
  downloadName: string;
  format: string;
  mimeType: string;
  installHint: string;
  candidatePaths: string[];
}

const VERIFIED_BUILD_DEFS: VerifiedBuildDescriptor[] = [
  {
    id: 'android',
    platform: 'Android',
    title: 'Android App (Signed Debug APK)',
    filename: 'app-debug.apk',
    downloadName: 'ZetFlix-app-debug.apk',
    format: 'APK',
    mimeType: 'application/vnd.android.package-archive',
    installHint: 'Tap to download on Android, then open the APK to install (enable Install unknown apps if prompted).',
    candidatePaths: [
      path.resolve(process.cwd(), 'APK_DOWNLOAD/app-debug.apk'),
      path.resolve(process.cwd(), '.build-outputs/app-debug.apk'),
      path.resolve(process.cwd(), '.build-outputs/multi-device/android/app-debug.apk'),
    ],
  },
  {
    id: 'web',
    platform: 'Web / Browser',
    title: 'Web / Browser Production Bundle',
    filename: 'ZetFlix-web-browser.zip',
    downloadName: 'ZetFlix-web-browser.zip',
    format: 'ZIP',
    mimeType: 'application/zip',
    installHint: 'Static compiled Vite web build ready to host on any web server or open locally.',
    candidatePaths: [
      path.resolve(process.cwd(), 'APK_DOWNLOAD/ZetFlix-web-browser.zip'),
      path.resolve(process.cwd(), '.build-outputs/multi-device/web/ZetFlix-web-browser.zip'),
    ],
  },
  {
    id: 'windows',
    platform: 'Windows x64',
    title: 'Windows Desktop App (64-bit)',
    filename: 'ZetFlix-windows-x64.tar.gz',
    downloadName: 'ZetFlix-windows-x64.tar.gz',
    format: 'TAR.GZ',
    mimeType: 'application/gzip',
    installHint: 'Extract with Windows 11/10 Explorer (or tar -xzf / 7-Zip) and launch ZetFlix.exe.',
    candidatePaths: [
      path.resolve(process.cwd(), 'APK_DOWNLOAD/ZetFlix-windows-x64.tar.gz'),
      path.resolve(process.cwd(), '.build-outputs/multi-device/windows/ZetFlix-windows-x64.tar.gz'),
    ],
  },
  {
    id: 'macos',
    platform: 'macOS Apple Silicon (arm64)',
    title: 'macOS Desktop App (.app)',
    filename: 'ZetFlix-macos-arm64.tar.gz',
    downloadName: 'ZetFlix-macos-arm64.tar.gz',
    format: 'TAR.GZ',
    mimeType: 'application/gzip',
    installHint: 'Double-click to extract on macOS, then open ZetFlix.app.',
    candidatePaths: [
      path.resolve(process.cwd(), 'APK_DOWNLOAD/ZetFlix-macos-arm64.tar.gz'),
      path.resolve(process.cwd(), '.build-outputs/multi-device/macos/ZetFlix-macos-arm64.tar.gz'),
    ],
  },
  {
    id: 'linux',
    platform: 'Linux x64',
    title: 'Linux Desktop App (64-bit)',
    filename: 'ZetFlix-linux-x64.tar.gz',
    downloadName: 'ZetFlix-linux-x64.tar.gz',
    format: 'TAR.GZ',
    mimeType: 'application/gzip',
    installHint: 'Extract with tar -xzf ZetFlix-linux-x64.tar.gz and run ./ZetFlix-linux-x64/ZetFlix.',
    candidatePaths: [
      path.resolve(process.cwd(), 'APK_DOWNLOAD/ZetFlix-linux-x64.tar.gz'),
      path.resolve(process.cwd(), '.build-outputs/multi-device/linux/ZetFlix-linux-x64.tar.gz'),
    ],
  },
];

function formatFileSizeMb(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(mb >= 100 ? 0 : 1)} MB`;
}

function getAvailableBuilds() {
  const results: Array<{
    id: string;
    platform: string;
    title: string;
    filename: string;
    downloadName: string;
    format: string;
    mimeType: string;
    sizeBytes: number;
    sizeLabel: string;
    downloadUrl: string;
    relativePath: string;
    installHint: string;
    fullPath: string;
  }> = [];

  for (const def of VERIFIED_BUILD_DEFS) {
    for (const candidate of def.candidatePaths) {
      try {
        const stat = fs.statSync(candidate);
        if (stat.isFile() && stat.size > 1024 * 1024) {
          results.push({
            id: def.id,
            platform: def.platform,
            title: def.title,
            filename: def.filename,
            downloadName: def.downloadName,
            format: def.format,
            mimeType: def.mimeType,
            sizeBytes: stat.size,
            sizeLabel: formatFileSizeMb(stat.size),
            downloadUrl: `/download/${encodeURIComponent(def.filename)}`,
            relativePath: path.relative(process.cwd(), candidate),
            installHint: def.installHint,
            fullPath: candidate,
          });
          break;
        }
      } catch {
        // Candidate path does not exist; try next
      }
    }
  }
  return results;
}

const IOS_BUILD_NOTE =
  'Compiling and signing a native iOS .ipa package requires macOS with Xcode, which is not available on this Linux server.';

app.get('/api/downloads', (_req, res) => {
  const builds = getAvailableBuilds().map(({ fullPath: _fp, ...pub }) => pub);
  res.json({ builds, iosNote: IOS_BUILD_NOTE });
});

app.get(['/download/:filename', '/APK_DOWNLOAD/:filename'], (req, res) => {
  const requested = path.basename(String(req.params.filename || ''));
  const builds = getAvailableBuilds();
  const match = builds.find(
    (b) => b.filename === requested || b.downloadName === requested
  );
  if (!match) {
    res.status(404).json({ error: 'Requested build package not found.' });
    return;
  }
  res.setHeader('Content-Type', match.mimeType);
  res.setHeader('Content-Disposition', `attachment; filename="${match.downloadName}"`);
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(match.fullPath);
});

app.get(['/downloads', '/downloads/'], (_req, res) => {
  const builds = getAvailableBuilds();
  const escapeHtml = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const cardsHtml = builds
    .map(
      (b) => `
      <div style="background:#18181b;border:1px solid ${b.id === 'android' ? 'rgba(16,185,129,0.45)' : 'rgba(255,255,255,0.12)'};border-radius:16px;padding:18px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px;">
        <div style="flex:1 1 260px;min-width:0;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span style="font-size:16px;font-weight:700;color:#fff;">${escapeHtml(b.title)}</span>
            <span style="font-size:12px;font-weight:600;padding:2px 8px;border-radius:6px;background:rgba(255,255,255,0.1);color:#e4e4e7;">${escapeHtml(b.format)} · ${escapeHtml(b.sizeLabel)}</span>
          </div>
          <p style="margin:6px 0 0;font-size:13px;color:#a1a1aa;line-height:1.45;">${escapeHtml(b.installHint)}</p>
        </div>
        <a href="${escapeHtml(b.downloadUrl)}" download="${escapeHtml(b.downloadName)}" style="display:inline-flex;align-items:center;justify-content:center;padding:10px 18px;border-radius:12px;font-size:13px;font-weight:700;text-decoration:none;background:${b.id === 'android' ? '#10b981' : '#27272a'};color:${b.id === 'android' ? '#000' : '#fff'};border:1px solid rgba(255,255,255,0.12);white-space:nowrap;">
          Download (${escapeHtml(b.sizeLabel)})
        </a>
      </div>`
    )
    .join('\n');

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>ZetFlix Multi-Device Downloads</title>
</head>
<body style="margin:0;background:#0b0b0f;color:#fff;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;padding:24px 16px;">
  <div style="max-width:760px;margin:0 auto;">
    <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;margin-bottom:20px;">
      <div>
        <h1 style="margin:0;font-size:24px;font-weight:800;">Zet<span style="color:#ef4444;">Flix</span> App Downloads</h1>
        <p style="margin:6px 0 0;font-size:13px;color:#a1a1aa;">Compiled real install packages ready for direct download.</p>
      </div>
      <a href="/" style="padding:8px 14px;border-radius:10px;background:#27272a;color:#fff;text-decoration:none;font-size:13px;font-weight:600;">Open ZetFlix Web</a>
    </div>
    <div style="display:flex;flex-direction:column;gap:12px;">
      ${cardsHtml}
    </div>
    <div style="margin-top:16px;padding:14px;border-radius:12px;background:rgba(245,158,11,0.1);border:1px solid rgba(245,158,11,0.3);font-size:12px;color:#fde68a;line-height:1.5;">
      <strong>iOS (.ipa) Note:</strong> ${escapeHtml(IOS_BUILD_NOTE)}
    </div>
  </div>
</body>
</html>`);
});

// ============================================================================
// VITE DEV MIDDLEWARE OR PRODUCTION STATIC SERVING
// ============================================================================
async function startServer() {
  app.get('/google6bfec40dbea2375b.html', (_req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send('google-site-verification: google6bfec40dbea2375b.html\n');
  });

  app.get('/robots.txt', (req, res) => {
    const proto = String(req.get('x-forwarded-proto') || req.protocol || 'https').split(',')[0].trim();
    const host = String(req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
    const baseUrl = host ? `${proto}://${host}` : '';
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /api/',
        'Disallow: /admin',
        'Disallow: /admin-panel',
        `Sitemap: ${baseUrl}/sitemap.xml`,
      ].join('\n') + '\n'
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const proto = String(req.get('x-forwarded-proto') || req.protocol || 'https').split(',')[0].trim();
    const host = String(req.get('x-forwarded-host') || req.get('host') || 'localhost:3000').split(',')[0].trim();
    const baseUrl = `${proto}://${host}`;
    const escapeXml = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const today = new Date().toISOString().slice(0, 10);

    const urlEntries: Array<{ loc: string; lastmod: string; changefreq: string; priority: string }> = [
      { loc: `${baseUrl}/`, lastmod: today, changefreq: 'daily', priority: '1.0' },
    ];

    for (const v of store.db.videos.filter((item) => item.visibility === 'published').slice(0, 100)) {
      urlEntries.push({
        loc: `${baseUrl}/?v=${encodeURIComponent(v.id)}`,
        lastmod: (v.createdAt || today).slice(0, 10),
        changefreq: 'weekly',
        priority: '0.8',
      });
    }

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlEntries
  .map(
    (entry) => `  <url>
    <loc>${escapeXml(entry.loc)}</loc>
    <lastmod>${escapeXml(entry.lastmod)}</lastmod>
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>
`;
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.send(xml);
  });

  app.get(['/sw.js', '/dev-sw.js'], (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Service-Worker-Allowed', '/');
    next();
  });

  app.get('/manifest.json', (_req, res, next) => {
    res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
    next();
  });

  app.get('/admin-sw.js', (_req, res, next) => {
    res.setHeader('Service-Worker-Allowed', '/admin');
    next();
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: {
          server: httpServer,
          path: '/__vite_ws',
        },
      },
      appType: 'spa',
    });
    app.use((req, _res, next) => {
      if (req.method === 'GET' && (req.path === '/admin' || req.path === '/admin/')) {
        req.url = '/admin.html';
      } else if (
        req.method === 'GET' &&
        (req.path === '/admin-panel' || req.path === '/admin-panel/')
      ) {
        req.url = '/admin-panel.html';
      }
      next();
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get(['/admin', '/admin/*', '/admin.html'], (_req, res) => {
      res.sendFile(path.join(distDir, 'admin.html'));
    });
    app.get(['/admin-panel', '/admin-panel/*', '/admin-panel.html'], (_req, res) => {
      res.sendFile(path.join(distDir, 'admin-panel.html'));
    });
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`ZetFlix server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
