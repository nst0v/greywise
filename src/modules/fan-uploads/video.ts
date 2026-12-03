import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

import { z } from 'zod';

import { env } from '@/lib/env';

const exec = promisify(execFile);
const probeSchema = z.object({
  format: z.object({ duration: z.coerce.number().positive().max(60) }),
  streams: z.array(
    z.object({
      codec_type: z.string(),
      width: z.number().optional(),
      height: z.number().optional(),
    }),
  ),
});
export function validateVideoProbe(
  input: unknown,
  fanCam: boolean,
  trimStart = 0,
  trimEnd?: number,
) {
  const parsed = probeSchema.parse(input);
  const stream = parsed.streams.find((value) => value.codec_type === 'video');
  if (!stream?.width || !stream.height || stream.width * stream.height > 40_000_000)
    throw new Error('validation');
  const duration = parsed.format.duration;
  if (
    (fanCam && duration > 30.5) ||
    trimStart >= duration ||
    (trimEnd !== undefined && (trimEnd > duration + 0.1 || trimEnd <= trimStart))
  )
    throw new Error('validation');
  const end = Math.min(trimEnd ?? duration, duration, fanCam ? 30 : 60);
  if (end - trimStart > (fanCam ? 30 : 60) + 0.05) throw new Error('validation');
  return { duration: end - trimStart, start: trimStart, end };
}
export async function processFanVideo(
  data: Buffer,
  options: { fanCam: boolean; trimStart?: number; trimEnd?: number },
) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'greywiese-video-'));
  const input = path.join(directory, 'input');
  const output = path.join(directory, 'output.mp4');
  const poster = path.join(directory, 'poster.webp');
  try {
    await writeFile(input, data, { mode: 0o600 });
    const probe = await exec(
      env.FFPROBE_PATH,
      [
        '-v',
        'error',
        '-protocol_whitelist',
        'file,pipe',
        '-show_format',
        '-show_streams',
        '-of',
        'json',
        input,
      ],
      { timeout: 30_000, maxBuffer: 1024 * 1024 },
    );
    const trim = validateVideoProbe(
      JSON.parse(probe.stdout),
      options.fanCam,
      options.trimStart,
      options.trimEnd,
    );
    const filters = options.fanCam
      ? 'scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,setsar=1'
      : 'scale=720:720:force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2,setsar=1';
    await exec(
      env.FFMPEG_PATH,
      [
        '-nostdin',
        '-v',
        'error',
        '-protocol_whitelist',
        'file,pipe',
        '-ss',
        String(trim.start),
        '-i',
        input,
        '-t',
        String(trim.duration),
        '-map',
        '0:v:0',
        '-map',
        '0:a:0?',
        '-map_metadata',
        '-1',
        '-map_chapters',
        '-1',
        '-vf',
        filters,
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        '24',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        '-b:a',
        '128k',
        '-movflags',
        '+faststart',
        '-threads',
        '2',
        '-y',
        output,
      ],
      { timeout: 180_000, maxBuffer: 1024 * 1024 },
    );
    await exec(
      env.FFMPEG_PATH,
      [
        '-nostdin',
        '-v',
        'error',
        '-i',
        output,
        '-frames:v',
        '1',
        '-map_metadata',
        '-1',
        '-y',
        poster,
      ],
      { timeout: 30_000, maxBuffer: 1024 * 1024 },
    );
    return {
      video: await readFile(output),
      poster: await readFile(poster),
      duration: trim.duration,
    };
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
export async function decodeHeic(data: Buffer) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'greywiese-heic-'));
  try {
    const input = path.join(directory, 'input.heic');
    const output = path.join(directory, 'output.png');
    await writeFile(input, data, { mode: 0o600 });
    await exec(env.HEIF_CONVERT_PATH, [input, output], { timeout: 30_000, maxBuffer: 1024 * 1024 });
    return readFile(output);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
