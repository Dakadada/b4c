// Instagram tells the page how tall each post is; fit its frame to that.
const frames = [...document.querySelectorAll('.gave iframe')];
window.addEventListener('message', (event) => {
  if (event.origin !== 'https://www.instagram.com') return;
  let message;
  try { message = typeof event.data === 'string' ? JSON.parse(event.data) : event.data; } catch { return; }
  const height = Number(message?.details?.height);
  const frame = frames.find((el) => el.contentWindow === event.source);
  if (frame && message.type === 'MEASURE' && height > 200) frame.style.height = `${Math.min(height, 1200)}px`;
});
