// Bản sao kiểu dữ liệu của _workflows/schemas/storyboard.schema.json — sửa schema thì sửa cả file này.

export type TemplateType =
  | 'hook_title'
  | 'broll_fullscreen'
  | 'talking_point'
  | 'stat_callout'
  | 'quote_card'
  | 'split_compare'
  | 'list_reveal'
  | 'timeline'
  | 'screen_demo'
  | 'chapter_card'
  | 'outro_cta'
  | 'battle_map'
  | 'anim_scene'
  | 'rubik_cube';

export type CameraMotion =
  | 'static'
  | 'slow_zoom_in'
  | 'slow_zoom_out'
  | 'punch_in'
  | 'pan_left'
  | 'pan_right'
  | 'pan_up'
  | 'pan_down'
  | 'ken_burns'
  | 'parallax'
  | 'shake_light';

export type Transition = 'cut' | 'crossfade' | 'whip' | 'zoom_through' | 'slide_left' | 'slide_up' | 'glitch' | 'fade_from_black';

export type Asset = {
  kind: 'ai_image' | 'ai_video' | 'stock' | 'screen_capture' | 'own_footage' | 'text_only';
  generator: string;
  file: string | null;
  status: 'todo' | 'generated' | 'approved' | 'rejected';
  negative_prompt: string | null;
  aspect_ratio: string;
  source_license: string | null;
};

export type Scene = {
  scene_id: string;
  chapter: string;
  script_ref: string;
  start_frame: number;
  duration_frames: number;
  start_sec: number;
  duration_sec: number;
  template_type: TemplateType;
  template_props: Record<string, unknown>;
  voice_text: string;
  on_screen_text: string | null;
  visual_asset_prompt: string | null;
  asset: Asset;
  camera_motion: CameraMotion;
  sfx_cue: {name: string; offset_frames: number; gain_db: number} | null;
  transition_in: Transition;
  notes?: string;
};

export type TimingWord = {text: string; start_frame: number; end_frame: number; join_next?: boolean};
export type TimingBlock = {block_id: string; start_frame: number; end_frame: number; words?: TimingWord[]};

export type Storyboard = {
  episode_id: string;
  format: 'long' | 'short';
  fps: number;
  width: number;
  height: number;
  theme?: string;
  /** Kiểu phụ đề: phrase (mặc định) | karaoke — components/Subtitles.tsx */
  subtitle_style?: 'phrase' | 'karaoke';
  timing_source: 'measured' | 'estimated';
  audio: {
    voice_file: string | null;
    voice_frames: number;
    total_frames: number;
    total_duration_sec: number;
    music_file: string | null;
    /** nâng/hạ cả nhạc nền so với mức chuẩn (dB) — mặc định 0 */
    music_gain_db?: number;
    lufs_target: number;
  };
  scenes: Scene[];
  /** Do scripts/render.mjs bổ sung lúc dựng — không có trong file storyboard */
  render?: {
    draft: boolean;
    available_files: string[];
    timing_blocks: TimingBlock[];
    missing_assets: number;
    /** mã khối → tên vai (cột Vai của kịch bản phim hoạt hình); không có cột Vai thì rỗng */
    block_roles?: Record<string, string>;
    /** ảnh kiểm --clean: không phụ đề, không nhãn NHÁP (ảnh dùng lại trong phim, vd thẻ hồi tưởng) */
    clean?: boolean;
    /** ngôn ngữ lời thoại của tập ("vi" | "en"…) — chữ cố định của khuôn dựng theo ngôn ngữ này (src/lib/i18n.ts) */
    lang?: string;
  };
};

export type TemplateProps = {scene: Scene; sb: Storyboard};
