#!/usr/bin/env bash
# =============================================================================
# agy_run.sh — Cổng duy nhất để Claude Code gọi Antigravity CLI (agy) headless.
#
# Cách dùng (prompt đọc từ stdin — luôn dùng heredoc có NHÁY ĐƠN để giữ nguyên
# các ký tự " $ ` trong yêu cầu):
#
#   bash _workflows/bin/agy_run.sh [-m <model>] [--read-only] [--raw] [--dry-run] <<'AGY_PROMPT_EOF'
#   ...yêu cầu nguyên văn...
#   AGY_PROMPT_EOF
#
#   -m <model>   hydrogen | flash  (gói Pro) · thêm carbon | neon | argon (gói Ultra); chỉ ghi họ → mức high
#                kèm mức: hydrogen-xhigh, flash-low, carbon-medium, neon-xhigh … (carbon/argon/flash tối đa high)
#                hoặc ID đầy đủ trong `agy models` (vd: gemini-4-hydrogen-high, claude-opus-4-6-thinking)
#                họ không có trong `agy models` (vd hết gói Ultra) → mã 3 kèm danh sách hiện có
#                Không truyền → $AGY_DEFAULT_MODEL (mặc định: auto = model mạnh nhất đang có — Carbon High nếu
#                tài khoản gói Ultra, không thì Hydrogen High). `-m default` → để agy tự chọn model mặc định của nó.
#   --read-only  Không cấp quyền ghi file (hỏi–đáp, tra cứu).
#   --raw        Không chèn khối [ĐIỀU PHỐI] vào đầu prompt.
#   --dry-run    Chỉ in model đã phân giải + prompt cuối, không gọi agy.
#
# Mặc định chạy `--mode accept-edits` (agy headless ở chế độ Auto bị từ chối
# ghi file trong dự án này). Để bù lại, script tự kiểm:
#   - denied_actions trong kết quả JSON của agy  → mã 4
#   - file được bảo vệ bị agy sửa                → mã 5 (in đường dẫn bản chụp)
#
# Mã thoát: 0 thành công · 2 sai cách gọi · 3 lỗi model/agy · 4 agy bị từ chối
#           thao tác (đầu ra có thể thiếu) · 5 agy sửa file được bảo vệ
#           · 6 hết hạn mức (429 / RESOURCE_EXHAUSTED) — role_run.mjs chuyển sang kết nối dự phòng
#
# Biến môi trường (role_run.mjs đặt): STUDIO_ROLE, STUDIO_PROJECT → ghi kèm vào .studio/history.jsonl
# =============================================================================
set -uo pipefail

AGY="$(command -v agy 2>/dev/null || true)"
[ -z "$AGY" ] && AGY="${LOCALAPPDATA:-}/agy/bin/agy.exe"
if [ ! -f "$AGY" ] && ! command -v "$AGY" >/dev/null 2>&1; then
  echo "[agy_run] Không tìm thấy agy (đã thử PATH và %LOCALAPPDATA%\\agy\\bin)" >&2
  exit 2
fi

MODEL_ARG=""; RAW=0; DRY=0; READONLY=0
while [ $# -gt 0 ]; do
  case "$1" in
    -m|--model)  MODEL_ARG="${2:-}"; shift 2 ;;
    --raw)       RAW=1; shift ;;
    --dry-run)   DRY=1; shift ;;
    --read-only) READONLY=1; shift ;;
    -h|--help)   sed -n '2,29p' "$0"; exit 0 ;;
    *) echo "[agy_run] Tham số lạ: $1 (prompt phải truyền qua stdin)" >&2; exit 2 ;;
  esac
done

PROMPT="$(cat)"
if [ -z "${PROMPT//[[:space:]]/}" ]; then
  echo "[agy_run] Prompt rỗng — truyền yêu cầu qua stdin bằng heredoc" >&2
  exit 2
fi

# --- Phân giải tên gọi tắt → ID model thật, dựa trên `agy models` -------------
resolve_model() {
  local want="${1,,}" ids fam tier hit
  ids="$("$AGY" models 2>&1 | tr -d '\r' | awk -F'\t' 'NF>=2 {print $1}')"
  if [ -z "$ids" ]; then
    echo "[agy_run] Không lấy được danh sách model (agy models). Có thể cần đăng nhập: chạy 'agy' một lần trong terminal." >&2
    return 3
  fi
  if printf '%s\n' "$ids" | grep -qxF -- "$want"; then echo "$want"; return 0; fi
  if [[ "$want" =~ ^(carbon|neon|argon|hydrogen|flash)(-(low|medium|high|xhigh))?$ ]]; then
    fam="${BASH_REMATCH[1]}"; tier="${BASH_REMATCH[3]:-high}"
    hit="$(printf '%s\n' "$ids" | grep -E "^gemini-[0-9.]+-${fam}-${tier}\$" | sort -V -r | head -1)"
    if [ -n "$hit" ]; then echo "$hit"; return 0; fi
    echo "[agy_run] Không có model '${fam}' mức '${tier}'. Các lựa chọn hiện có:" >&2
    local alt; alt="$(printf '%s\n' "$ids" | grep -E -- "-${fam}-")"
    if [ -z "$alt" ]; then
      case "$fam" in
        carbon|neon|argon) echo "[agy_run]   ('${fam}' là model gói Gemini Ultra — tài khoản đang không có (hết gói Ultra/đăng nhập nhầm tài khoản?). Dùng hydrogen hoặc flash. Toàn bộ danh sách:)" >&2 ;;
        *)                 echo "[agy_run]   (agy không còn model họ '${fam}' — toàn bộ danh sách:)" >&2 ;;
      esac
      alt="$ids"
    fi
    printf '%s\n' "$alt" | sed 's/^/  - /' >&2
    return 3
  fi
  echo "[agy_run] Không nhận ra model '$1'. Xem danh sách: agy models" >&2
  return 3
}

HEADER='[ĐIỀU PHỐI] Tác vụ do Claude Code giao, chạy headless (agy -p).
- Đọc STUDIO_RULES.md trước khi làm (GEMINI.md đã được nạp). Tác vụ thuộc một tập (projects/<dự_án>/episodes/<ep_id>/) → đọc thêm project.json và rules.md của dự án đó, cùng formats/<format_id>/rules.md (format_id trong brief; brief cũ: short = short_giai_thich, long = video_dai); luật kiểu phim và luật dự án chỉ thêm/siết, không nới luật chung. Nếu được giao một skill, đọc TOÀN BỘ file skill trước khi làm.
- KHÔNG sửa bất kỳ STATUS.md nào (của xưởng hay của dự án) — Claude là người điều phối và sẽ cập nhật.
- KHÔNG sửa STUDIO_RULES.md, CLAUDE.md, GEMINI.md, _workflows/, formats/, .claude/, project.json và rules.md của dự án, autopilot.json của tập (ủy quyền của chủ kênh).
- KHÔNG đặt gate_status: approved. Chỉ ghi vào đúng các file đầu ra được chỉ định.
- Không chạy được lệnh shell trong phiên này: bước nào cần lệnh (vd studio.mjs validate) thì ghi rõ "chưa chạy được" — Claude sẽ kiểm.
- Không hỏi lại được: thiếu thông tin thì chọn giả định hợp lý và ghi rõ.
- Kết thúc bằng tóm tắt: Đã làm / File / Giả định & còn dang dở.
---'

ARGS=(--output-format json)
MODEL_ID=""
[ -z "$MODEL_ARG" ] && MODEL_ARG="${AGY_DEFAULT_MODEL:-auto}"
[ "${MODEL_ARG,,}" = "default" ] && MODEL_ARG=""
if [ "${MODEL_ARG,,}" = "auto" ]; then
  # Model mạnh nhất tài khoản đang có: Carbon high (gói Ultra) → Hydrogen high (gói Pro)
  MODEL_ID="$(resolve_model carbon 2>/dev/null)" || MODEL_ID="$(resolve_model hydrogen)" || exit 3
  ARGS+=(--model "$MODEL_ID")
elif [ -n "$MODEL_ARG" ]; then
  MODEL_ID="$(resolve_model "$MODEL_ARG")" || exit 3
  ARGS+=(--model "$MODEL_ID")
fi
[ "$READONLY" -eq 0 ] && ARGS+=(--mode accept-edits)

FINAL="$PROMPT"
[ "$RAW" -eq 0 ] && FINAL="${HEADER}"$'\n'"${PROMPT}"

echo "[agy_run] model=${MODEL_ID:-mặc định của agy} · ghi file: $([ "$READONLY" -eq 1 ] && echo không || echo có) · $(date '+%Y-%m-%d %H:%M:%S')" >&2
if [ "$DRY" -eq 1 ]; then printf '%s\n' "$FINAL"; exit 0; fi

# --- Chụp nhanh các file được bảo vệ ------------------------------------------
TMPD="${AGY_RUN_TMP:-$(mktemp -d)}"; mkdir -p "$TMPD"
SNAP="$TMPD/protected_$(date +%Y%m%d_%H%M%S).tar"
PROTECTED=()
for p in STATUS.md STUDIO_RULES.md CLAUDE.md GEMINI.md .gitignore .gitattributes studio.config.json _workflows formats .claude          projects/*/STATUS.md projects/*/project.json projects/*/rules.md; do
  [ -e "$p" ] && PROTECTED+=("$p")
done
[ "${#PROTECTED[@]}" -gt 0 ] && tar -cf "$SNAP" "${PROTECTED[@]}" 2>/dev/null
MARK="$TMPD/mark_$$"; touch "$MARK"

# --- Thẻ "Đang chạy" cho bảng tiến độ (_workflows/bin/dashboard.mjs) ----------
ROOT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
RUN_DIR="$ROOT_DIR/.studio/running"; mkdir -p "$RUN_DIR" 2>/dev/null
RUN_FILE="$RUN_DIR/agy_$$_$(date +%s).json"
case "$PROMPT" in
  *01_clone_dna_extractor*)   AUTO_TITLE="Gemini bóc DNA video mẫu (skill 01)" ;;
  *02_deep_topic_research*)   AUTO_TITLE="Gemini nghiên cứu & kiểm chứng số liệu (skill 02)" ;;
  *04_storyboard_architect*)  AUTO_TITLE="Gemini tối ưu prompt ảnh/video B-roll (skill 04)" ;;
  *06_youtube_packaging_seo*) AUTO_TITLE="Gemini làm gói SEO YouTube (skill 06)" ;;
  *) AUTO_TITLE="Gemini: $(printf '%s\n' "$PROMPT" | grep -m1 -v '^[[:space:]]*$' | cut -c1-100)" ;;
esac
RUN_TITLE="${AGY_TASK_TITLE:-$AUTO_TITLE}"
RUN_EP="$(printf '%s\n' "$PROMPT" | grep -o 'ep[0-9]\{2,3\}_[a-z0-9_]*' | head -1)"
node -e 'require("fs").writeFileSync(process.argv[1], JSON.stringify({kind: "agy", title: process.argv[2], ep: process.argv[3], model: process.argv[4], role: process.argv[5] || null, project: process.argv[6] || null, quota_group: "google_gemini", started: Math.floor(Date.now() / 1000)}))' \
  "$RUN_FILE" "$RUN_TITLE" "$RUN_EP" "${MODEL_ID:-mặc định}" "${STUDIO_ROLE:-}" "${STUDIO_PROJECT:-}" 2>/dev/null
finish_run() {
  local rc="$1"
  [ -f "$RUN_FILE" ] && node -e '
    const fs = require("fs"); const r = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    fs.appendFileSync(process.argv[2], JSON.stringify({...r, ended: Math.floor(Date.now() / 1000), rc: Number(process.argv[3])}) + "\n");' \
    "$RUN_FILE" "$ROOT_DIR/.studio/history.jsonl" "$rc" 2>/dev/null
  rm -f "$RUN_FILE"
}
trap 'finish_run $?' EXIT

# --- Chạy agy (cờ phải đứng TRƯỚC -p) ----------------------------------------
OUT="$TMPD/out_$$.json"
"$AGY" "${ARGS[@]}" -p "$FINAL" > "$OUT"
RC=$?

# --- Đọc kết quả JSON ----------------------------------------------------------
PARSED="$(node -e '
const fs = require("fs");
const lines = fs.readFileSync(process.argv[1], "utf8").split(/\r?\n/).filter((l) => l.trim().startsWith("{"));
let j = null;
for (const l of lines.reverse()) { try { j = JSON.parse(l); break; } catch {} }
if (!j) { console.log("NOJSON"); process.exit(0); }
console.log(j.status || "UNKNOWN");
console.log((j.denied_actions || []).map((d) => d.action).join(","));
console.log(j.model || "");
console.log("---RESPONSE---");
console.log(j.response || "");
' "$OUT" 2>/dev/null)"

STATUS_LINE="$(printf '%s\n' "$PARSED" | sed -n '1p')"
DENIED="$(printf '%s\n' "$PARSED" | sed -n '2p')"
if [ "$STATUS_LINE" = "NOJSON" ] || [ -z "$STATUS_LINE" ]; then
  cat "$OUT"
else
  printf '%s\n' "$PARSED" | sed -n '/^---RESPONSE---$/,$p' | sed '1d'
fi

FINAL_RC=0
if [ "$RC" -ne 0 ] || { [ -n "$STATUS_LINE" ] && [ "$STATUS_LINE" != "SUCCESS" ] && [ "$STATUS_LINE" != "NOJSON" ]; }; then
  echo "[agy_run] agy kết thúc lỗi (mã $RC, status=$STATUS_LINE) — xem dòng AGY_ERROR/error: ở trên" >&2
  FINAL_RC=3
  if grep -qiE '(^|[^0-9])429([^0-9]|$)|RESOURCE_EXHAUSTED|quota|rate.?limit' "$OUT" 2>/dev/null; then
    echo "[agy_run] → hết hạn mức (429) — mã 6; vai trò có kết nối dự phòng thì role_run.mjs tự chuyển" >&2
    FINAL_RC=6
  fi
fi
if [ -n "$DENIED" ]; then
  echo "[agy_run] ⚠ agy bị từ chối thao tác: $DENIED — file đầu ra có thể thiếu hoặc chưa đủ" >&2
  [ "$FINAL_RC" -eq 0 ] && FINAL_RC=4
fi

# --- Kiểm file được bảo vệ -----------------------------------------------------
if [ -f "$SNAP" ]; then
  CHANGED="$(tar -df "$SNAP" 2>&1 | grep -v -i 'mod time differs' | sed 's/^/  /')"
  NEWF="$(find "${PROTECTED[@]}" -type f -newer "$MARK" 2>/dev/null | sed 's/^/  + /')"
  if [ -n "$CHANGED" ] || [ -n "$NEWF" ]; then
    echo "[agy_run] ✗ agy đã đụng vào file được bảo vệ:" >&2
    [ -n "$CHANGED" ] && printf '%s\n' "$CHANGED" >&2
    [ -n "$NEWF" ] && printf '%s\n' "$NEWF" >&2
    echo "[agy_run]   Bản chụp trước khi chạy: $SNAP  (khôi phục 1 file: tar -xf \"$SNAP\" <đường_dẫn>)" >&2
    FINAL_RC=5
  fi
fi
rm -f "$MARK" "$OUT"
[ "$FINAL_RC" -ne 5 ] && rm -f "$SNAP"
exit "$FINAL_RC"
