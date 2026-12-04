import { execFile } from 'child_process';
import fs from 'fs';
import path from 'path';

function runExec(cmd: string, args: string[], timeoutMs = 120_000): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { timeout: timeoutMs }, (error, stdout, stderr) => {
      if (error) {
        reject(error);
        return;
      }
      resolve({ stdout, stderr });
    });
  });
}

export interface VideoProcessResult {
  filename: string;
  url: string;
  primeUrl: string;
  thumbnailUrl: string;
  duration: string;
  wasNormalUpscaledToHD: boolean;
  qualityStatus: string;
  width: number;
  height: number;
}

export interface ProbedVideoInfo {
  width: number;
  height: number;
  codecName: string;
  pixFmt: string;
  durationSeconds: number;
}

function formatSecondsAsLabel(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return '';
  const rounded = Math.max(1, Math.round(totalSeconds));
  const hrs = Math.floor(rounded / 3600);
  const mins = Math.floor((rounded % 3600) / 60);
  const secs = rounded % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export async function probeVideoInfo(filePath: string): Promise<ProbedVideoInfo | null> {
  try {
    const { stdout } = await runExec(
      'ffprobe',
      [
        '-v',
        'error',
        '-select_streams',
        'v:0',
        '-show_entries',
        'stream=width,height,codec_name,pix_fmt:format=duration',
        '-of',
        'json',
        filePath,
      ],
      15_000
    );
    const parsed = JSON.parse(stdout) as {
      streams?: Array<{ width?: number; height?: number; codec_name?: string; pix_fmt?: string }>;
      format?: { duration?: string };
    };
    const stream = parsed.streams?.[0];
    if (!stream) return null;
    const width = Number(stream.width);
    const height = Number(stream.height);
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
      return null;
    }
    const durationRaw = Number(parsed.format?.duration ?? 0);
    return {
      width,
      height,
      codecName: String(stream.codec_name ?? '').toLowerCase(),
      pixFmt: String(stream.pix_fmt ?? '').toLowerCase(),
      durationSeconds: Number.isFinite(durationRaw) && durationRaw > 0 ? durationRaw : 0,
    };
  } catch {
    return null;
  }
}

export async function probeVideoDimensions(
  filePath: string
): Promise<{ width: number; height: number } | null> {
  const info = await probeVideoInfo(filePath);
  if (!info) return null;
  return { width: info.width, height: info.height };
}

async function generateThumbnail(
  inputPath: string,
  thumbPath: string,
  durationSeconds: number
): Promise<boolean> {
  const seekSeconds =
    durationSeconds > 1.5
      ? Math.min(2, durationSeconds * 0.2).toFixed(2)
      : durationSeconds > 0.3
        ? (durationSeconds * 0.25).toFixed(2)
        : '0';

  const attemptCapture = async (seek: string): Promise<boolean> => {
    const tmpThumb = `${thumbPath}.tmp.jpg`;
    try {
      await runExec(
        'ffmpeg',
        [
          '-y',
          '-ss',
          seek,
          '-i',
          inputPath,
          '-vframes',
          '1',
          '-vf',
          "scale='min(960,iw)':-2",
          '-q:v',
          '3',
          tmpThumb,
        ],
        20_000
      );
      if (fs.existsSync(tmpThumb) && fs.statSync(tmpThumb).size > 0) {
        fs.renameSync(tmpThumb, thumbPath);
        return true;
      }
    } catch {
      // Fallback below
    }
    try {
      if (fs.existsSync(tmpThumb)) fs.unlinkSync(tmpThumb);
    } catch {
      // Ignore cleanup error
    }
    return false;
  };

  if (await attemptCapture(seekSeconds)) return true;
  if (seekSeconds !== '0') {
    return attemptCapture('0');
  }
  return false;
}

async function generatePrimeVariant(inputPath: string, primePath: string): Promise<void> {
  if (fs.existsSync(primePath)) return;
  const tmpPrimePath = `${primePath}.tmp.mp4`;
  const scaleExpr =
    "scale='if(gt(iw,ih),-2,1080)':'if(gt(iw,ih),1080,-2)':flags=lanczos,unsharp=5:5:0.75:3:3:0.35";
  try {
    await runExec(
      'ffmpeg',
      [
        '-y',
        '-threads',
        '0',
        '-i',
        inputPath,
        '-vf',
        scaleExpr,
        '-r',
        '60',
        '-c:v',
        'libx264',
        '-preset',
        'ultrafast',
        '-crf',
        '19',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        '-b:a',
        '160k',
        '-movflags',
        '+faststart',
        tmpPrimePath,
      ],
      240_000
    );
    if (fs.existsSync(tmpPrimePath) && fs.statSync(tmpPrimePath).size > 0) {
      fs.renameSync(tmpPrimePath, primePath);
    }
  } catch {
    try {
      if (fs.existsSync(tmpPrimePath)) fs.unlinkSync(tmpPrimePath);
    } catch {
      // Ignore cleanup error
    }
  }
}

const BROWSER_NATIVE_EXTS = new Set(['.mp4', '.webm']);
const MP4_BROWSER_CODECS = new Set(['h264']);
const WEBM_BROWSER_CODECS = new Set(['vp8', 'vp9', 'av1']);

export async function processUploadedVideo(
  uploadsDir: string,
  filename: string
): Promise<VideoProcessResult> {
  const inputPath = path.join(uploadsDir, filename);
  const ext = path.extname(filename).toLowerCase();
  const baseName = path.basename(filename, ext);

  const info = await probeVideoInfo(inputPath);
  if (!info) {
    return {
      filename,
      url: `/uploads/${filename}`,
      primeUrl: `/uploads/${filename}`,
      thumbnailUrl: '',
      duration: '',
      wasNormalUpscaledToHD: false,
      qualityStatus: 'HD',
      width: 1280,
      height: 720,
    };
  }

  const { width, height, codecName, pixFmt, durationSeconds } = info;
  const shortSide = Math.min(width, height);
  const isNormalQuality = shortSide < 720;

  const isPlayableNativeFormat =
    (ext === '.mp4' && MP4_BROWSER_CODECS.has(codecName) && (!pixFmt || pixFmt === 'yuv420p' || pixFmt === 'yuvj420p')) ||
    (ext === '.webm' && WEBM_BROWSER_CODECS.has(codecName));

  const needsTranscode = isNormalQuality || !BROWSER_NATIVE_EXTS.has(ext) || !isPlayableNativeFormat;

  let finalFilename = filename;
  let finalPath = inputPath;
  let finalWidth = width;
  let finalHeight = height;
  let finalDurationSeconds = durationSeconds;
  let convertedSuccess = false;

  if (needsTranscode) {
    const hdFilename = `${baseName}_hd.mp4`;
    const hdPath = path.join(uploadsDir, hdFilename);
    const tmpHdPath = `${hdPath}.tmp.mp4`;
    const scaleFilter = isNormalQuality
      ? "scale='if(gt(iw,ih),-2,720)':'if(gt(iw,ih),720,-2)':flags=lanczos,unsharp=5:5:0.5:3:3:0.25"
      : 'scale=trunc(iw/2)*2:trunc(ih/2)*2';

    try {
      await runExec(
        'ffmpeg',
        [
          '-y',
          '-threads',
          '0',
          '-i',
          inputPath,
          '-vf',
          scaleFilter,
          '-c:v',
          'libx264',
          '-preset',
          'ultrafast',
          '-crf',
          '21',
          '-pix_fmt',
          'yuv420p',
          '-c:a',
          'aac',
          '-b:a',
          '128k',
          '-movflags',
          '+faststart',
          tmpHdPath,
        ],
        240_000
      );
      if (fs.existsSync(tmpHdPath) && fs.statSync(tmpHdPath).size > 0) {
        fs.renameSync(tmpHdPath, hdPath);
        finalFilename = hdFilename;
        finalPath = hdPath;
        convertedSuccess = true;
        const newInfo = await probeVideoInfo(hdPath);
        if (newInfo) {
          finalWidth = newInfo.width;
          finalHeight = newInfo.height;
          if (newInfo.durationSeconds > 0) {
            finalDurationSeconds = newInfo.durationSeconds;
          }
        }
        try {
          fs.unlinkSync(inputPath);
        } catch {
          // Ignore cleanup error
        }
      }
    } catch {
      try {
        if (fs.existsSync(tmpHdPath)) fs.unlinkSync(tmpHdPath);
      } catch {
        // Ignore cleanup error
      }
    }
  }

  const thumbFilename = `${baseName}_thumb.jpg`;
  const thumbPath = path.join(uploadsDir, thumbFilename);
  const thumbOk = await generateThumbnail(finalPath, thumbPath, finalDurationSeconds);

  const primeFilename = `${baseName}_prime.mp4`;
  const primePath = path.join(uploadsDir, primeFilename);
  void generatePrimeVariant(finalPath, primePath);

  const effectiveShortSide = Math.min(finalWidth, finalHeight);

  return {
    filename: finalFilename,
    url: `/uploads/${finalFilename}`,
    primeUrl: `/uploads/${primeFilename}`,
    thumbnailUrl: thumbOk ? `/uploads/${thumbFilename}` : '',
    duration: formatSecondsAsLabel(finalDurationSeconds),
    wasNormalUpscaledToHD: isNormalQuality && convertedSuccess,
    qualityStatus:
      isNormalQuality && convertedSuccess
        ? 'Auto-converted to HD'
        : effectiveShortSide >= 1080
          ? 'Full HD 1080p'
          : 'HD 720p',
    width: finalWidth,
    height: finalHeight,
  };
}
