// 選んだBGMをページ再読み込み後も覚えておく。音はユーザーが再生ボタンを押したときだけ流す。
(function () {
  'use strict';
  const select = document.getElementById('bgm-track');
  const audio = document.getElementById('bgm-audio');
  const key = 'bridge-helper-bgm';
  if (!select || !audio) return;

  try {
    const saved = localStorage.getItem(key);
    if (saved && [...select.options].some((option) => option.value === saved)) {
      select.value = saved;
      audio.src = `assets/music/${encodeURIComponent(saved)}`;
    }
  } catch (_) {}

  select.addEventListener('change', () => {
    const track = select.value;
    try { track ? localStorage.setItem(key, track) : localStorage.removeItem(key); } catch (_) {}
    const wasPlaying = !audio.paused;
    if (!track) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      return;
    }
    audio.src = `assets/music/${encodeURIComponent(track)}`;
    audio.load();
    if (wasPlaying) audio.play().catch(() => {});
  });
})();
