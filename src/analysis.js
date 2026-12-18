/* Scientific measurement functions: no white-balance, gamma, rendering or demosaicing.
   This module can be unit tested independently of the WebAssembly decoder. */
export function clamp(x, min, max) { return Math.max(min, Math.min(max, x)); }
export function normalizeRoi(r) {
  const x0 = clamp(Math.min(r.x0, r.x1), 0, 1);
  const x1 = clamp(Math.max(r.x0, r.x1), 0, 1);
  const y0 = clamp(Math.min(r.y0, r.y1), 0, 1);
  const y1 = clamp(Math.max(r.y0, r.y1), 0, 1);
  return { x0, x1, y0, y1 };
}
export function rectForImage(roi, width, height) {
  const r = normalizeRoi(roi);
  // Use consistent fractional image coordinates; pixel inclusion is exact.
  const x0 = clamp(Math.floor(r.x0 * width), 0, width - 1);
  const x1 = clamp(Math.ceil(r.x1 * width), x0 + 1, width);
  const y0 = clamp(Math.floor(r.y0 * height), 0, height - 1);
  const y1 = clamp(Math.ceil(r.y1 * height), y0 + 1, height);
  return { x0, x1, y0, y1, width: x1-x0, height: y1-y0 };
}
export function measureRaw({pixels, rawWidth, rawHeight, marginLeft, marginTop, width, height, roi, channel='green', colorAt, blackAt, maxAt}) {
  if (!(pixels instanceof Uint16Array)) throw new TypeError('Expected unpacked 16-bit mosaic data.');
  if (pixels.length !== rawWidth * rawHeight) throw new Error(`Unexpected RAW pixel layout: ${pixels.length} samples vs ${rawWidth}×${rawHeight}.`);
  if (marginLeft < 0 || marginTop < 0 || marginLeft+width>rawWidth || marginTop+height>rawHeight) throw new Error('Active image bounds are outside the RAW buffer.');
  const rect = rectForImage(roi, width, height);
  let n=0, mean=0, m2=0, corrected=0, blackSum=0, saturated=0, knownMax=0;
  for (let y=rect.y0; y<rect.y1; y++) {
    const row=y+marginTop;
    const base=row*rawWidth+marginLeft;
    for (let x=rect.x0; x<rect.x1; x++) {
      const c=colorAt(row,x+marginLeft);
      if (channel==='green' && c!==1 && c!==3) continue;
      const v=pixels[base+x];
      const black=Number(blackAt(c)) || 0;
      const max=Number(maxAt(c));
      n++;
      const delta=v-mean; mean+=delta/n; m2+=delta*(v-mean);
      blackSum+=black;
      corrected+=v-black; // deliberately not clamped at 0
      if (Number.isFinite(max) && max>0) { knownMax++; if (v>=max-2) saturated++; }
    }
  }
  if (!n) throw new Error('No photosites matched the selected region and channel.');
  return {
    rect, sampleCount:n, meanRaw:mean, meanCorrected:corrected/n,
    meanBlackLevel:blackSum/n, standardDeviation:n>1?Math.sqrt(m2/(n-1)):0,
    saturationPct:knownMax===n ? 100*saturated/n : null,
    saturationCount:knownMax===n ? saturated : null
  };
}
export function createRawPreview({pixels,rawWidth,rawHeight,marginLeft,marginTop,width,height,colorAt,blackAt,targetWidth=1050}) {
  const outWidth=Math.min(targetWidth,width);
  const outHeight=Math.max(1,Math.round(outWidth*height/width));
  const values=new Float32Array(outWidth*outHeight);
  const histogram=new Uint32Array(16384); // only for finding preview stretch
  for(let py=0;py<outHeight;py++) {
    const y=clamp(Math.floor((py+.5)*height/outHeight),0,height-1);
    for(let px=0;px<outWidth;px++) {
      const x=clamp(Math.floor((px+.5)*width/outWidth),0,width-1);
      // Approximate local green-pixel luminance. This is display-only.
      let sum=0,n=0;
      for(let dy=0;dy<2;dy++) for(let dx=0;dx<2;dx++) {
        const row=marginTop+Math.min(height-1,y+dy);
        const col=marginLeft+Math.min(width-1,x+dx);
        const color=colorAt(row,col);
        if(color!==1 && color!==3) continue;
        sum+=Math.max(0,pixels[row*rawWidth+col]-(Number(blackAt(color))||0));n++;
      }
      // Some mosaic layouts have no green classification: use the chosen sample.
      const v=n?sum/n:Math.max(0,pixels[(y+marginTop)*rawWidth+x+marginLeft]);
      values[py*outWidth+px]=v;
      histogram[clamp(Math.round(v),0,16383)]++;
    }
  }
  const threshold=Math.floor(values.length*.993);
  let cumulative=0,white=16383;
  for(let i=0;i<histogram.length;i++) { cumulative+=histogram[i];if(cumulative>=threshold){white=Math.max(1,i);break;} }
  const rgba=new Uint8ClampedArray(values.length*4);
  for(let i=0;i<values.length;i++) {
    const norm=clamp(values[i]/white,0,1);
    const v=Math.round(255*Math.pow(norm,.45));
    const offset=i*4;rgba[offset]=rgba[offset+1]=rgba[offset+2]=v;rgba[offset+3]=255;
  }
  return {width:outWidth,height:outHeight,rgba};
}
