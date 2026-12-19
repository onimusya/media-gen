#!/bin/bash
set -eu

# Run from the repository root. Append --dry-run to validate the options.
case "${1:-}" in
  google)
    shift
    # Google uses duration and instrumental settings as prompt guidance.
    node ./skills/media-generation/scripts/media-gen.mjs music generate \
      --provider google \
      --model lyria-3.5 \
      --prompt "A chamber miniature with felt piano, warm cello, and sparse brushed percussion. Develop a quiet four-note motif and end on a gentle resolving chord." \
      --duration 30 \
      --instrumental \
      --output ./outputs/lyria-music.mp3 \
      --json "$@"
    ;;
  google-lyria4)
    shift
    # Lyria 4 WAV output with lyrics. Add --reference-audio ./ref.wav (instrumental only) for a style reference.
    printf "[Verse]\nSoft rain on the window\n[Chorus]\nWe hum along\n" > ./outputs/lyria4-lyrics.txt
    node ./skills/media-generation/scripts/media-gen.mjs music generate \
      --provider google \
      --model lyria-4 \
      --prompt "A warm 30-second folk song with fingerpicked guitar." \
      --lyrics ./outputs/lyria4-lyrics.txt \
      --output ./outputs/lyria4-music.wav \
      --json "$@"
    ;;
  elevenlabs)
    shift
    # ElevenLabs receives track length and instrumental mode as API parameters.
    node ./skills/media-generation/scripts/media-gen.mjs music generate \
      --provider elevenlabs \
      --model music_v2_5 \
      --prompt "An acoustic bossa nova miniature with nylon-string guitar, upright bass, and soft brushes. End with a gentle resolved chord." \
      --duration 10 \
      --instrumental \
      --output ./outputs/elevenlabs-music.mp3 \
      --json "$@"
    ;;
  *)
    echo "Usage: bash examples/music-generate.sh {google|google-lyria4|elevenlabs} [--dry-run]" >&2
    exit 2
    ;;
esac
