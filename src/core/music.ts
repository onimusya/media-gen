import { existsSync, statSync, writeFileSync } from 'node:fs';
import { extname } from 'node:path';
import { MediaGenError } from './errors.js';
import type { MediaResult, MusicGenerationInput } from './provider.js';
import { ensureParentDir } from '../utils/fs.js';

/** Models that accept one instrumental WAV/MP3 reference clip. */
export const REFERENCE_AUDIO_MODELS: Record<string, string[]> = { google: ['lyria-4'] };
const MAX_REFERENCE_AUDIO_BYTES = 50 * 1024 * 1024;

export type MusicFormat = 'mp3' | 'wav';

export function musicFormat(outputFile: string): MusicFormat | undefined {
  const ext = extname(outputFile).toLowerCase();
  return ext === '.mp3' ? 'mp3' : ext === '.wav' ? 'wav' : undefined;
}

/** Sibling file for returned lyrics: `song.wav` -> `song.lyrics.txt`. */
export function lyricsPathFor(outputFile: string): string {
  return outputFile.slice(0, outputFile.length - extname(outputFile).length) + '.lyrics.txt';
}

export function validateMusicInput(input: MusicGenerationInput, provider: string): void {
  if (!input.prompt.trim()) {
    throw new MediaGenError('INVALID_INPUT', 'A music prompt is required.', { provider });
  }
  const format = musicFormat(input.outputFile);
  if (!format) {
    throw new MediaGenError('INVALID_INPUT', 'Music output must use the .mp3 or .wav extension.', { provider });
  }
  if (format === 'wav' && provider !== 'google') {
    throw new MediaGenError('INVALID_INPUT', `Provider "${provider}" only returns MP3 music; use a .mp3 output path.`, {
      provider,
      suggestion: 'Use --provider google for WAV output.',
    });
  }
  if (input.duration !== undefined && (!Number.isFinite(input.duration) || input.duration <= 0)) {
    throw new MediaGenError('INVALID_INPUT', 'Music duration must be a positive number of seconds.', { provider });
  }
  if (input.lyrics !== undefined) {
    if (provider !== 'google') {
      throw new MediaGenError('CAPABILITY_NOT_SUPPORTED', `Provider "${provider}" does not support --lyrics.`, {
        provider,
        suggestion: 'Use --provider google, or put the lyrics in the prompt.',
      });
    }
    if (!input.lyrics.trim()) {
      throw new MediaGenError('INVALID_INPUT', 'The lyrics file is empty.', { provider });
    }
    if (input.instrumental) {
      throw new MediaGenError('INVALID_INPUT', '--lyrics cannot be combined with --instrumental.', { provider });
    }
  }
  if (input.referenceAudio !== undefined) {
    if (!REFERENCE_AUDIO_MODELS[provider]?.includes(input.model)) {
      throw new MediaGenError('CAPABILITY_NOT_SUPPORTED', `Reference audio is only supported by Google lyria-4 (got ${provider}/${input.model || 'default'}).`, {
        provider,
        suggestion: 'Use --provider google --model lyria-4.',
      });
    }
    const ext = extname(input.referenceAudio).toLowerCase();
    if (ext !== '.wav' && ext !== '.mp3') {
      throw new MediaGenError('INVALID_INPUT', 'Reference audio must be a .wav or .mp3 file.', { provider });
    }
    if (!existsSync(input.referenceAudio) || !statSync(input.referenceAudio).isFile()) {
      throw new MediaGenError('FILE_NOT_FOUND', `Reference audio not found: ${input.referenceAudio}`, { provider });
    }
    const size = statSync(input.referenceAudio).size;
    if (size === 0 || size > MAX_REFERENCE_AUDIO_BYTES) {
      throw new MediaGenError('INVALID_INPUT', `Reference audio must be between 1 byte and ${MAX_REFERENCE_AUDIO_BYTES / 1024 / 1024} MB.`, {
        provider,
        suggestion: 'Use a short instrumental clip (3 seconds or longer; only about 30 seconds is used as style).',
      });
    }
  }
  if (provider === 'elevenlabs') {
    if (input.duration !== undefined && (input.duration < 3 || input.duration > 600)) {
      throw new MediaGenError('INVALID_INPUT', 'ElevenLabs Music duration must be between 3 and 600 seconds.', { provider });
    }
    if ([...input.prompt].length > 4100) {
      throw new MediaGenError('INVALID_INPUT', 'ElevenLabs Music prompts must be at most 4100 characters.', { provider });
    }
  }
}

/** Throws a clear, non-retryable error when the provider blocked the request. */
export function prohibitedContentError(provider: string, hasReferenceAudio: boolean): MediaGenError {
  return new MediaGenError(
    'CONTENT_POLICY_VIOLATION',
    hasReferenceAudio
      ? 'Google blocked the request as prohibited_content. The reference audio probably contains vocals; it must be purely instrumental.'
      : 'Google blocked the request as prohibited_content.',
    { provider, suggestion: hasReferenceAudio ? 'Use an instrumental-only clip. Do not retry the same input.' : 'Do not retry with the same prompt.' },
  );
}

export function saveMusic(
  input: MusicGenerationInput,
  audio: Buffer,
  provider: string,
  startTime: number,
  text?: string,
): MediaResult {
  const { outputFile, overwrite } = input;
  const format = musicFormat(outputFile) || 'mp3';
  if (format === 'wav') {
    if (audio.length < 12 || audio.toString('ascii', 0, 4) !== 'RIFF' || audio.toString('ascii', 8, 12) !== 'WAVE') {
      throw new MediaGenError('API_ERROR', 'The provider returned no valid WAV data.', { provider });
    }
  } else {
    const hasId3Tag = audio.toString('ascii', 0, 3) === 'ID3';
    const hasMpegFrame = audio[0] === 0xff && (audio[1] & 0xe0) === 0xe0;
    if (audio.length < 4 || (!hasId3Tag && !hasMpegFrame)) {
      throw new MediaGenError('API_ERROR', 'The provider returned no valid MP3 data.', { provider });
    }
  }
  const lyricsFile = input.lyrics !== undefined && text?.trim() ? lyricsPathFor(outputFile) : undefined;
  ensureParentDir(outputFile);
  const flag = overwrite ? 'w' : 'wx';
  const write = (file: string, data: Buffer | string) => {
    try {
      writeFileSync(file, data, { flag });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
        throw new MediaGenError('FILE_ALREADY_EXISTS', `File already exists: ${file}`, {
          suggestion: 'Use --overwrite to replace existing files.',
        });
      }
      throw error;
    }
  };
  // Check the lyrics file before writing audio so a failure never leaves a half-saved result.
  if (lyricsFile && !overwrite && existsSync(lyricsFile)) {
    throw new MediaGenError('FILE_ALREADY_EXISTS', `File already exists: ${lyricsFile}`, {
      suggestion: 'Use --overwrite to replace existing files.',
    });
  }
  write(outputFile, audio);
  if (lyricsFile) write(lyricsFile, text!.trim() + '\n');
  return {
    outputFile,
    mimeType: format === 'wav' ? 'audio/wav' : 'audio/mpeg',
    sizeBytes: audio.length,
    durationMs: Date.now() - startTime,
    ...(lyricsFile && { lyricsFile }),
  };
}
