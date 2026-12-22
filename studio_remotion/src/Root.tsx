import React from 'react';
import {Composition, Still} from 'remotion';
import {Episode} from './Episode';
import {Thumbnail} from './Thumbnail';
import {GALLERY} from './fixtures';
import type {Storyboard} from './lib/types';

const meta = ({props}: {props: Storyboard}) => ({
  durationInFrames: props.audio.total_frames,
  fps: props.fps,
  width: props.width,
  height: props.height,
});

export const RemotionRoot: React.FC = () => (
  <>
    {/* Video của một tập — props = episodes/<ep_id>/03_storyboard.json (+ phần "render" do scripts/render.mjs thêm) */}
    <Composition id="Episode" component={Episode} fps={30} width={1920} height={1080} durationInFrames={GALLERY.audio.total_frames} defaultProps={GALLERY} calculateMetadata={meta} />
    {/* Mỗi template một cảnh, dữ liệu mẫu — để soát giao diện */}
    <Composition id="Gallery" component={Episode} fps={30} width={1920} height={1080} durationInFrames={GALLERY.audio.total_frames} defaultProps={GALLERY} calculateMetadata={meta} />
    {/* Ảnh bìa video dài 1280×720 — props do scripts/render.mjs --thumbs tạo từ 04_youtube_seo.md */}
    <Still id="Thumbnail" component={Thumbnail} width={1280} height={720} defaultProps={{bg: null, text: 'MƯU KẾ KHÔNG NGỜ', theme: 'default', side: 'left' as const}} />
    {/* Ảnh bìa Shorts 1080×1920 (khổ dọc) — kệ Shorts cắt ảnh bìa thành ô dọc, ảnh 16:9 chỉ còn dải giữa */}
    <Still id="ThumbnailShort" component={Thumbnail} width={1080} height={1920} defaultProps={{bg: null, text: 'MƯU KẾ KHÔNG NGỜ', theme: 'default', side: 'left' as const, vertical: true}} />
  </>
);
