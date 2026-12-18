import { LibRaw } from '@colorhythm/libraw-wasm';
import wasmUrl from '@colorhythm/libraw-wasm/libraw.wasm?url';
import { measureRaw, createRawPreview } from './analysis.js';

let initPromise;
function initialize() {
  if (!initPromise) {
    initPromise = (async () => {
      const response = await fetch(wasmUrl);
      if (!response.ok) throw new Error(`Unable to load the RAW decoder (HTTP ${response.status}).`);
      await LibRaw.initialize(await response.arrayBuffer());
      return LibRaw.version();
    })();
  }
  return initPromise;
}

function getMetadata(d, file) {
  const camera = d.getIParams() || {};
  const info = d.getImgOther() || {};
  const shutter = Number(info.shutter);
  return {
    name: file.name,
    fileSize: file.size,
    camera: [camera.normalized_make || camera.make, camera.normalized_model || camera.model].filter(Boolean).join(' ').trim() || 'Unknown camera',
    shutter: Number.isFinite(shutter) && shutter > 0 ? shutter : null,
    aperture: Number(info.aperture) || null,
    iso: Number(info.iso_speed) || null,
    width: d.getActiveWidth(),
    height: d.getActiveHeight(),
    rawWidth: d.getRawWidth(),
    rawHeight: d.getRawHeight(),
    marginLeft: d.getLeftMargin(),
    marginTop: d.getTopMargin(),
    decoderVersion: LibRaw.version()
  };
}

async function decode(file, action) {
  await initialize();
  const d = new LibRaw();
  await d.waitUntilReady();
  try {
    d.open(await file.arrayBuffer());
    d.unpack();
    const pixels = d.getRawImage();
    if (pixels === null) throw new Error('This file does not expose a single-channel RAW sensor mosaic.');
    const meta = getMetadata(d, file);
    // Sony α7 V uses a 2×2 Bayer CFA. Cache its repeating color pattern
    // and calibration levels so the ROI loop makes no WASM calls per pixel.
    const pattern = [d.color(0,0), d.color(0,1), d.color(1,0), d.color(1,1)];
    const blackLevels = [0,1,2,3].map(c => Number(d.getBlackLevel(c)) || 0);
    const commonMax = Number(d.getColorMaximum());
    const maxima = [0,1,2,3].map(c => {
      const linear = Number(d.getLinearMax(c));
      return linear > 0 ? linear : (commonMax > 0 ? commonMax : null);
    });
    const settings = {
      pixels,
      rawWidth: meta.rawWidth,
      rawHeight: meta.rawHeight,
      marginLeft: meta.marginLeft,
      marginTop: meta.marginTop,
      width: meta.width,
      height: meta.height,
      colorAt: (r,c) => pattern[((r&1)<<1) | (c&1)],
      blackAt: (color) => blackLevels[color] ?? 0,
      maxAt: (color) => maxima[color] ?? null
    };
    return action(meta, settings);
  } finally {
    d.dispose();
  }
}
self.onmessage = async (event) => {
  const { type, requestId, file, files, roi, channel } = event.data;
  try {
    if (type === 'preview') {
      const result = await decode(file, (meta, settings) => ({
        meta, preview: createRawPreview(settings)
      }));
      const array = result.preview.rgba;
      self.postMessage({type:'preview',requestId, meta:result.meta, preview:result.preview},[array.buffer]);
    } else if (type === 'analyze') {
      for (let index=0; index<files.length; index++) {
        const f = files[index];
        self.postMessage({type:'progress',requestId,index,total:files.length,name:f.name});
        try {
          const row = await decode(f, (meta, settings) => ({
            ...meta, ...measureRaw({...settings,roi,channel}), channel
          }));
          self.postMessage({type:'row',requestId,index,row});
        } catch (error) {
          self.postMessage({type:'row',requestId,index,row:{name:f.name,error:error.message || String(error)}});
        }
      }
      self.postMessage({type:'complete',requestId,total:files.length});
    }
  } catch (error) {
    self.postMessage({type:'error',requestId,message:error.message || String(error)});
  }
};
