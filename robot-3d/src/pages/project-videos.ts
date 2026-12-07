// Use the descriptive caption link as the single source for each demonstration.
for (const video of document.querySelectorAll<HTMLVideoElement>('video[data-project-video]')) {
  const link = video.closest('figure')?.querySelector<HTMLAnchorElement>('figcaption a[href$=".mp4"]');
  if (!link) continue;
  video.src = link.href;
  video.controls = true;
}
