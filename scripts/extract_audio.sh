export LC_ALL=C
set -euo pipefail

VIDEO="${1:-}"
if [ -z "$VIDEO" ]; then
  if [ -f "gemini_generated_video_b7c1bb86.mp4" ]; then
    VIDEO="gemini_generated_video_b7c1bb86.mp4"
  else
    VIDEO=$(find . -maxdepth 3 -name "*.mp4" | head -n 1 || true)
  fi
fi

if [ -z "$VIDEO" ] || [ ! -f "$VIDEO" ]; then
  echo "Ошибка: MP4-видео не найдено в папке проекта."
  echo "Положите видео в корень проекта или укажите путь вручную:"
  echo "  bash scripts/extract_audio.sh ~/Downloads/имя_видео.mp4"
  exit 1
fi

if ! command -v ffmpeg >/dev/null 2>&1; then
  echo "Ошибка: ffmpeg не найден. Установите его командой: brew install ffmpeg"
  exit 1
fi

echo "Источник аудио: $VIDEO"
OUT="public/assets/audio"
mkdir -p "$OUT"

TMP_DIR="$(mktemp -d)"
TMP_WAV="$TMP_DIR/source_48k.wav"
trap 'rm -rf "$TMP_DIR"' EXIT

# 0. Разово извлекаем чистый PCM WAV 48kHz для миллисекундной точности таймкодов
ffmpeg -y -hide_banner -loglevel error -i "$VIDEO" -vn -ac 2 -ar 48000 -c:a pcm_s16le "$TMP_WAV"

slice_sfx() {
  local name="$1" start="$2" dur="$3" extra_af="${4:-anull}"
  local fade_out
  fade_out=$(awk "BEGIN {printf \"%.3f\", ($dur > 0.12 ? $dur - 0.06 : $dur * 0.5)}")
  ffmpeg -y -hide_banner -loglevel error -ss "$start" -t "$dur" -i "$TMP_WAV" \
    -af "${extra_af},afade=t=in:st=0:d=0.015,afade=t=out:st=${fade_out}:d=0.055,alimiter=limit=0.95" \
    -ar 44100 -ac 2 -c:a libmp3lame -q:a 2 "$OUT/$name"
}

# 1. Прямая нарезка 19 оригинальных звуков из видео
slice_sfx "amb_arena_waterfall.mp3"     0.05  1.05 "highpass=f=60"
slice_sfx "sfx_tile_swap.mp3"           1.12  0.42 "highpass=f=120"
slice_sfx "sfx_match_mana_whoosh.mp3"   1.58  1.14 "highpass=f=90"
slice_sfx "sfx_egg_crack.mp3"           2.78  1.44 "highpass=f=70"
slice_sfx "sfx_dragon_hatch.mp3"        4.22  1.66 "anull"
slice_sfx "sfx_guardian_aura_chord.mp3" 5.95  1.70 "anull"
slice_sfx "sfx_fireball_cast.mp3"       7.72  0.78 "highpass=f=80"
slice_sfx "sfx_explosion_impact.mp3"    8.52  0.93 "lowshelf=g=4:f=110"
slice_sfx "sfx_water_splash.mp3"        9.10  0.72 "highpass=f=220,treble=g=4"
slice_sfx "sfx_summon_pop.mp3"          9.85  0.90 "anull"
slice_sfx "sfx_guardian_drag.mp3"      10.80  1.35 "highpass=f=140"
slice_sfx "sfx_merge_evolve.mp3"       12.22  0.83 "anull"
slice_sfx "sfx_water_torrent.mp3"      12.85  1.10 "anull"
slice_sfx "sfx_guardian_place.mp3"     14.00  0.70 "lowpass=f=3200"
slice_sfx "sfx_frost_breath.mp3"       14.75  0.97 "highpass=f=250"
slice_sfx "sfx_chain_lightning.mp3"    15.74  1.21 "highpass=f=180,treble=g=3"
slice_sfx "sfx_board_cascade.mp3"      16.96  0.86 "anull"
slice_sfx "sfx_fireworks.mp3"          17.82  1.03 "anull"
slice_sfx "sfx_victory_fanfare.mp3"    18.85  1.18 "anull"

# 2. Производные сэмплы Батча 3 из аудиоматериала этого же видео
slice_sfx "sfx_booster_create.mp3"      4.30  0.95 "asetrate=48000*1.32,aresample=44100,highpass=f=200"
slice_sfx "sfx_ice_shatter.mp3"         2.90  0.75 "asetrate=48000*1.25,aresample=44100,highpass=f=350,treble=g=5"
slice_sfx "sfx_boss_horn.mp3"          16.95  1.30 "asetrate=48000*0.68,aresample=44100,lowpass=f=1800,volume=1.35"

# 3. Бесшовный фоновый луп арены
ffmpeg -y -hide_banner -loglevel error \
  -ss 0.05 -t 1.05 -i "$TMP_WAV" \
  -ss 6.10 -t 1.55 -i "$TMP_WAV" \
  -filter_complex "[0:a]afade=t=in:st=0:d=0.04,afade=t=out:st=1.01:d=0.04,aloop=loop=6:size=96000,volume=0.85[w];[1:a]afade=t=in:st=0:d=0.05,afade=t=out:st=1.50:d=0.05,asetrate=48000*0.98,aresample=48000,aloop=loop=4:size=96000,lowpass=f=2600,volume=0.45[m];[w][m]amix=inputs=2:duration=shortest,volume=1.5,afade=t=in:st=0:d=0.25,afade=t=out:st=5.70:d=0.30,alimiter=limit=0.95" \
  -t 6.0 -ar 44100 -ac 2 -c:a libmp3lame -q:a 2 "$OUT/amb_arena_loop.mp3"

# 4. Бесшовный тревожный луп для фазы Босса-Голема
ffmpeg -y -hide_banner -loglevel error \
  -ss 2.80 -t 1.35 -i "$TMP_WAV" \
  -ss 16.96 -t 0.85 -i "$TMP_WAV" \
  -filter_complex "[0:a]afade=t=in:st=0:d=0.05,afade=t=out:st=1.30:d=0.05,asetrate=48000*0.72,aresample=48000,aloop=loop=4:size=96000,lowpass=f=1400,volume=0.85[r];[1:a]afade=t=in:st=0:d=0.04,afade=t=out:st=0.81:d=0.04,asetrate=48000*0.75,aresample=48000,aloop=loop=5:size=96000,lowpass=f=1900,volume=0.65[b];[r][b]amix=inputs=2:duration=shortest,volume=1.5,afade=t=in:st=0:d=0.20,afade=t=out:st=4.75:d=0.25,alimiter=limit=0.95" \
  -t 5.0 -ar 44100 -ac 2 -c:a libmp3lame -q:a 2 "$OUT/bgm_boss_loop.mp3"

echo "Готово: все 24 аудиоассета сохранены в $OUT/"
ls -lh "$OUT"
