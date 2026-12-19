/**
 * Skill file content generator.
 * Generates SKILL.md following the Agent Skills specification (https://agentskills.io).
 */

export function generateSkillContent(): string {
  return `---
name: media-generation
description: Generate and edit images, create videos and music, synthesize speech, transcribe and translate audio using multiple AI providers (OpenAI, Google, ElevenLabs, Deepgram, Fal, Luma, Replicate, Stability, Runway, OpenRouter, Edge TTS). Use when the user asks to create media assets, generate pictures, make videos or music, produce voiceovers, transcribe recordings, or work with any visual/audio content.
compatibility: Requires Node.js 18+ and at least one provider API key configured in .env (Edge TTS is free, no key needed)
metadata:
  author: Francis Hor <francishoe@gmail.com>
  version: "1.0"
allowed-tools: Bash(node:*)
---

# Media Generation

Run the CLI with Node.js. Always use \`--json\` for parseable output.

\`\`\`bash
node ./skills/media-generation/scripts/media-gen.mjs <command> [options] --json
\`\`\`

## Commands

| Command | Purpose |
|---------|---------|
| \`image generate\` | Generate images from text prompts |
| \`image edit\` | Edit existing images with a prompt |
| \`video generate\` | Generate video from text (async) |
| \`video image-to-video\` | Animate an image into video |
| \`video extend\` | Extend an existing video |
| \`music generate\` | Generate an MP3 or WAV from a text prompt |
| \`voice tts\` | Text to speech synthesis |
| \`voice clone\` | Clone a voice from audio samples |
| \`voice isolate\` | Isolate voice from background audio |
| \`audio transcribe\` | Transcribe audio to text |
| \`audio translate\` | Translate audio to another language |
| \`providers list\` | List all providers with capabilities, models, and voices |
| \`providers models\` | List all models across all providers |
| \`providers models --provider <id>\` | List models/voices for a specific provider |
| \`config init\` | Initialize project-level config |
| \`config init --global\` | Initialize user-level config at ~/.media-gen/ |
| \`config validate\` | Check which providers are configured |
| \`job status\` | Check async job status |
| \`job download\` | Download completed async job result |

## Configuration

Defaults are set via \`.env\` (project root or ~/.media-gen/.env for global):

\`\`\`
MEDIA_GEN_DEFAULT_PROVIDER=openrouter
MEDIA_GEN_DEFAULT_MODEL=openai/gpt-image-2
MEDIA_GEN_VOICE_PROVIDER=edge-tts
MEDIA_GEN_VOICE_ID=en-US-EmmaMultilingualNeural
MEDIA_GEN_VIDEO_PROVIDER=google
MEDIA_GEN_VIDEO_MODEL=gemini-omni-1.2-flash
MEDIA_GEN_AUDIO_PROVIDER=deepgram
MEDIA_GEN_AUDIO_MODEL=nova-3
MEDIA_GEN_MUSIC_PROVIDER=google
MEDIA_GEN_MUSIC_MODEL=
\`\`\`

## Examples

### Image generation

\`\`\`bash
node ./skills/media-generation/scripts/media-gen.mjs image generate \\
  --prompt "A pixel art fantasy arena" \\
  --output ./outputs/arena.png \\
  --json
\`\`\`

Google Nano Banana models (\`--provider google\`): \`gemini-nano-banana-3\` (up to 8K, aspect ratios down to 1:8 and 8:1), \`gemini-nano-banana-2.1\` (default), \`gemini-3.1-flash-lite-image\`, \`gemini-3-pro-image\`, \`gemini-2.5-flash-image\` (legacy, about 1K). \`gemini-3.1-flash-image\` is deprecated and still works. \`--size\` maps to the nearest supported aspect ratio and a 1K/2K/4K/8K tier. Editing takes one reference image and no mask.

### Music generation

\`\`\`bash
node ./skills/media-generation/scripts/media-gen.mjs music generate --provider google --prompt "Gentle orchestral piano" --instrumental --output ./outputs/lyria.mp3 --json
node ./skills/media-generation/scripts/media-gen.mjs music generate --provider google --model lyria-4 --prompt "Warm lo-fi piano" --instrumental --output ./outputs/lyria4.mp3 --json
node ./skills/media-generation/scripts/media-gen.mjs music generate --provider elevenlabs --prompt "Bright acoustic bossa nova" --duration 15 --instrumental --output ./outputs/eleven.mp3 --json
node ./skills/media-generation/scripts/media-gen.mjs music generate --provider google --model lyria-4 --prompt "Warm folk song" --lyrics ./lyrics.txt --reference-audio ./ref.wav --output ./outputs/song.wav --json
\`\`\`
Google writes WAV when \`--output\` ends in \`.wav\`; ElevenLabs returns MP3 only. Lyria 4 accepts \`--reference-audio <file.wav|mp3>\`, one purely instrumental clip (3 s or longer, about 30 s is used as style reference); vocals in the clip are blocked as \`prohibited_content\` (\`CONTENT_POLICY_VIOLATION\`, do not retry). \`--lyrics <file>\` appends lyrics and structure to the prompt (use \`[Verse]\`, \`[Chorus]\`, \`[Bridge]\` tags or \`[0:00 - 0:10] Intro: ...\` sections); the returned text is saved to \`<output>.lyrics.txt\` (extension replaced, for example \`song.wav\` gives \`song.lyrics.txt\`) and returned as \`lyricsFile\`.

### Text to speech (Edge TTS - free)

\`\`\`bash
node ./skills/media-generation/scripts/media-gen.mjs voice tts \\
  --provider edge-tts \\
  --voice-id en-US-EmmaMultilingualNeural \\
  --text "Hello world" \\
  --output ./outputs/voice.mp3 \\
  --json
\`\`\`

### Text to speech (with defaults, minimal)

\`\`\`bash
node ./skills/media-generation/scripts/media-gen.mjs voice tts \\
  --text "Just provide text" \\
  --output ./outputs/speech.mp3 \\
  --json
\`\`\`

### List providers and voices

\`\`\`bash
node ./skills/media-generation/scripts/media-gen.mjs providers list --json
node ./skills/media-generation/scripts/media-gen.mjs providers models --provider edge-tts --json
node ./skills/media-generation/scripts/media-gen.mjs providers models --provider elevenlabs --json
\`\`\`

### Transcription

\`\`\`bash
node ./skills/media-generation/scripts/media-gen.mjs audio transcribe \\
  --input ./audio/recording.mp3 \\
  --output ./outputs/transcript.json \\
  --json
\`\`\`

## Rules

- Use \`--json\` for all calls.
- Use \`--dry-run\` before expensive operations when unsure.
- Never use \`--overwrite\` unless the user confirms.
- Keep outputs inside the project workspace.
- For video, use \`--wait\` only when the user wants the file immediately.
- Check the \`ok\` field in every response before proceeding.
- On error, show the \`suggestion\` field to the user.
- Edge TTS is free and requires no API key.
`;
}
