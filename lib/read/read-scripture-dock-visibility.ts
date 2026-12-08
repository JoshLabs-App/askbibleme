/** 章页与地图页常驻；其它读经子页仅在朗读中/准备中显示。对齐 App 统一播放坞规则。 */
export function shouldShowReadScriptureAudioDock(opts: {
  readChapterAudioAvailable: boolean;
  onChapterPage: boolean;
  onMapPage?: boolean;
  playing: boolean;
  scripturePreparing: boolean;
}): boolean {
  if (!opts.readChapterAudioAvailable) return false;
  if (opts.onChapterPage || opts.onMapPage) return true;
  return opts.playing || opts.scripturePreparing;
}
