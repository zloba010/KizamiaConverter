// Конвертация аудио через ffmpeg.wasm
let ffmpeg = null;

async function getFFmpeg() {
  if (ffmpeg) return ffmpeg;

  const { FFmpeg } = await import('https://esm.sh/@ffmpeg/ffmpeg@0.12.10');
  const { toBlobURL } = await import('https://esm.sh/@ffmpeg/util@0.12.1');

  ffmpeg = new FFmpeg();
  ffmpeg.on('log', ({ message }) => console.log('[ffmpeg]', message));

  const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm';
  await ffmpeg.load({
    coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
    wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
  });

  return ffmpeg;
}

export async function convertAudio(file, targetMime, onProgress) {
  const ff = await getFFmpeg();

  const srcExt = file.name.split('.').pop().toLowerCase() || 'bin';
  const inputName = 'input.' + srcExt;

  const targetMap = {
    'audio/mpeg': { codec: 'libmp3lame', ext: 'mp3' },
    'audio/wav': { codec: 'pcm_s16le', ext: 'wav' },
    'audio/flac': { codec: 'flac', ext: 'flac' },
    'audio/ogg': { codec: 'libvorbis', ext: 'ogg' },
    'audio/mp4': { codec: 'aac', ext: 'm4a' },
    'audio/opus': { codec: 'libopus', ext: 'opus' },
    'audio/aiff': { codec: 'pcm_s16be', ext: 'aiff' },
    'audio/x-ms-wma': { codec: 'wmav2', ext: 'wma' },
  };
  const { codec, ext } = targetMap[targetMime] || { codec: 'libmp3lame', ext: 'mp3' };
  const outputName = 'output.' + ext;

  await ff.writeFile(inputName, new Uint8Array(await file.arrayBuffer()));

  ff.on('progress', ({ progress }) => {
    onProgress?.(Math.round(progress * 100));
  });

  await ff.exec(['-i', inputName, '-acodec', codec, outputName]);

  const data = await ff.readFile(outputName);
  onProgress?.(100);

  return new Blob([data], { type: targetMime });
}