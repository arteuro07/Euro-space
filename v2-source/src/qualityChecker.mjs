// Contrôle le MP4 produit : format, intégrité, images noires, gel, son.
import { execFileSync, spawnSync } from 'node:child_process';
const ff = args => spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...args], { encoding: 'utf8' });

export function checkVideo(path, expect) {
  const info = JSON.parse(execFileSync('ffprobe', ['-v','error','-count_frames','-show_streams','-show_format','-of','json', path]));
  const v = info.streams.find(s => s.codec_type === 'video'), a = info.streams.find(s => s.codec_type === 'audio');
  const decode = spawnSync('ffmpeg', ['-v','error','-i',path,'-f','null','-'], { encoding: 'utf8' });
  const black = (ff(['-i',path,'-vf','blackdetect=d=0.2:pix_th=0.08','-an','-f','null','-']).stderr.match(/black_start/g) ?? []).length;
  const frozen = (ff(['-i',path,'-vf','freezedetect=n=0.001:d=0.8','-an','-f','null','-']).stderr.match(/freeze_start/g) ?? []).length;
  const vol = ff(['-i',path,'-af','volumedetect','-vn','-f','null','-']).stderr;
  const mean = +(vol.match(/mean_volume: (-?[\d.]+)/)?.[1] ?? -99);
  const checks = {
    'résolution': [v.width === expect.width && v.height === expect.height, `${v.width}x${v.height}`],
    'images/s': [v.r_frame_rate === `${expect.fps}/1`, v.r_frame_rate],
    'nombre d\'images': [+v.nb_read_frames === expect.fps*expect.duration, v.nb_read_frames],
    'durée': [Math.abs(+info.format.duration - expect.duration) < .08, info.format.duration],
    'codec': [v.codec_name === 'h264' && v.pix_fmt === 'yuv420p' && a?.codec_name === 'aac', `${v.codec_name}/${v.pix_fmt}/${a?.codec_name}`],
    'décodage sans erreur': [decode.status === 0 && !decode.stderr.trim(), decode.stderr.trim() || 'ok'],
    'pas d\'écran noir': [black === 0, black],
    'pas d\'image gelée': [frozen === 0, frozen],
    'son audible': [mean > -40, `${mean} dB`],
  };
  return { ok: Object.values(checks).every(x => x[0]), checks };
}
