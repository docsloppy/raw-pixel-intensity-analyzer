import './styles.css';
import { normalizeRoi, rectForImage } from './analysis.js';
import { normalizedExposureSeconds, exposureInputValue } from './exposure.js';

const $ = (s) => document.getElementById(s);
const ui = {
  chooseFiles: $('chooseFiles'), clearFiles: $('clearFiles'), fileInput: $('fileInput'), dropzone: $('dropzone'),
  status: $('status'), progressShell: $('progressShell'), progressBar: $('progressBar'),
  canvasStack: $('canvasStack'), previewCanvas: $('previewCanvas'), roiCanvas: $('roiCanvas'),
  imagePlaceholder: $('imagePlaceholder'), imageName: $('imageName'), imageSize: $('imageSize'),
  camera: $('camera'), exposure: $('exposure'), aperture: $('aperture'), iso: $('iso'), resolution: $('resolution'),
  roiDimensions: $('roiDimensions'), roiPixels: $('roiPixels'), channel: $('channel'),
  centerRoi: $('centerRoi'), fullRoi: $('fullRoi'), analyzeBtn: $('analyzeBtn'),
  resultBody: $('resultBody'), resultsCount: $('resultsCount'), exportBtn: $('exportBtn'),
  copyBtn: $('copyBtn'), footStatus: $('footStatus'), photoCount: $('photoCount'), qualityNotes: $('qualityNotes')
};
const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
let files = [];
let rows = [];
let image = null;
let roi = {x0:.25,y0:.25,x1:.75,y1:.75};
let busy = false;
let sequence = 0;
let pendingPreview = 0;
let pendingAnalysis = 0;
let pointerStart = null;
const fmt = (n, decimals=2) => Number.isFinite(n) ? n.toLocaleString('en-US',{minimumFractionDigits:decimals,maximumFractionDigits:decimals}) : '—';
const percent = (n) => n === null || n === undefined ? '—' : `${fmt(n,2)}%`;
const escapeHTML = (s) => String(s).replace(/[&<>"']/g, x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
function setStatus(message, kind='') { ui.status.textContent=message;ui.status.className=`status ${kind}`; }
function setBusy(value){ busy=value;ui.chooseFiles.disabled=value;ui.clearFiles.disabled=value||!files.length;ui.fileInput.disabled=value;ui.analyzeBtn.disabled=value||!image;ui.centerRoi.disabled=value||!image;ui.fullRoi.disabled=value||!image;ui.channel.disabled=value; }
function staleResults() {
  rows=[];
  ui.resultBody.innerHTML='<tr><td colspan="6" class="empty-table">Select “Analyze all photographs” to calculate values for this region.</td></tr>';
  ui.resultsCount.textContent='0 photos';
  ui.exportBtn.disabled=ui.copyBtn.disabled=true;
  ui.footStatus.textContent='Measurements need updating';
  ui.qualityNotes.hidden=true;ui.qualityNotes.textContent='';
}
function exposureDisplay(t) {
  if(!Number.isFinite(t) || t<=0) return '—';
  const normalized=normalizedExposureSeconds(t);
  const inv=1/normalized;
  return inv>=2 && Math.abs(inv-Math.round(inv))/inv<.0001
    ? `1/${Math.round(inv)} s (${normalized} s)`
    : `${normalized} s`;
}
function updateRoiNumbers() {
  if(!image) {ui.roiDimensions.textContent='—';ui.roiPixels.textContent='— pixels';return;}
  const r=rectForImage(roi,image.meta.width,image.meta.height);
  ui.roiDimensions.textContent=`${r.width.toLocaleString()} × ${r.height.toLocaleString()} px`;
  ui.roiPixels.textContent=`${(r.width*r.height).toLocaleString()} total sensor positions`;
}
function drawRoi() {
  if(!image) return;
  const c=ui.roiCanvas,ctx=c.getContext('2d');
  ctx.clearRect(0,0,c.width,c.height);
  const r=normalizeRoi(roi);
  const x=r.x0*c.width,y=r.y0*c.height,w=(r.x1-r.x0)*c.width,h=(r.y1-r.y0)*c.height;
  ctx.fillStyle='rgba(255,197,53,.14)';ctx.fillRect(x,y,w,h);
  ctx.lineWidth=Math.max(2,c.width/550);ctx.setLineDash([10,5]);ctx.strokeStyle='#ffe06e';ctx.strokeRect(x,y,w,h);ctx.setLineDash([]);
  const handle=Math.max(5,c.width/180);
  ctx.fillStyle='#ffe06e';
  [[x,y],[x+w,y],[x,y+h],[x+w,y+h]].forEach(([hx,hy])=>ctx.fillRect(hx-handle/2,hy-handle/2,handle,handle));
}
function drawPreview(p) {
  const main=ui.previewCanvas,over=ui.roiCanvas;
  main.width=over.width=p.width;
  main.height=over.height=p.height;
  const ctx=main.getContext('2d');
  ctx.putImageData(new ImageData(p.rgba,p.width,p.height),0,0);
  ui.canvasStack.hidden=false;ui.imagePlaceholder.hidden=true;
  drawRoi();
}
function updateMeta(meta) {
  ui.camera.textContent=meta.camera;
  ui.exposure.textContent=exposureDisplay(meta.shutter);
  ui.aperture.textContent=meta.aperture ? `f/${fmt(meta.aperture,1)}` : '—';
  ui.iso.textContent=meta.iso || '—';
  ui.resolution.textContent=`${meta.width.toLocaleString()} × ${meta.height.toLocaleString()}`;
  ui.imageName.textContent=meta.name;
  ui.imageSize.textContent=`${(meta.fileSize/1048576).toFixed(1)} MiB · ${meta.decoderVersion}`;
  updateRoiNumbers();
}
function beginPreview() {
  if(!files.length) return;
  image=null;setBusy(true);staleResults();
  ui.imagePlaceholder.hidden=false;ui.canvasStack.hidden=true;
  ui.imagePlaceholder.querySelector('strong').textContent='Decoding RAW image…';
  ui.imagePlaceholder.querySelector('small').textContent='The first preview may take a few seconds.';
  setStatus(`Opening ${files[0].name}…`);
  const requestId=++sequence;pendingPreview=requestId;
  worker.postMessage({type:'preview',requestId,file:files[0]});
}
function useFiles(newFiles) {
  if(busy) return;
  const accepted=Array.from(newFiles).filter(f=>/\.arw$/i.test(f.name));
  if(!accepted.length) {setStatus('Please choose one or more Sony .ARW photographs.','error');return;}
  files=accepted;roi={x0:.25,y0:.25,x1:.75,y1:.75};
  ui.photoCount.textContent=`${files.length} photo${files.length===1?'':'s'} selected`;
  ui.clearFiles.disabled=false;
  ui.progressShell.hidden=true;
  beginPreview();
}
ui.chooseFiles.addEventListener('click',()=>ui.fileInput.click());
ui.clearFiles.addEventListener('click',()=>{
  if(busy) return;
  files=[];rows=[];image=null;roi={x0:.25,y0:.25,x1:.75,y1:.75};
  ui.fileInput.value='';ui.progressShell.hidden=true;ui.progressBar.style.width='0%';
  ui.photoCount.textContent='No photos selected';
  ui.canvasStack.hidden=true;ui.imagePlaceholder.hidden=false;
  ui.imagePlaceholder.querySelector('strong').textContent='RAW image preview will appear here';
  ui.imagePlaceholder.querySelector('small').textContent='Drag to draw a rectangular measurement region';
  ui.imageName.textContent='No image loaded';ui.imageSize.textContent='—';
  for(const id of ['camera','exposure','aperture','iso','resolution'])ui[id].textContent='—';
  updateRoiNumbers();staleResults();setBusy(false);
  setStatus('Photos cleared. Choose new RAW photographs to begin.');
});
ui.fileInput.addEventListener('change',e=>{if(e.target.files.length) useFiles(e.target.files);ui.fileInput.value='';});
for(const evt of ['dragenter','dragover'])ui.dropzone.addEventListener(evt,e=>{e.preventDefault();if(!busy)ui.dropzone.classList.add('dragover')});
for(const evt of ['dragleave','drop'])ui.dropzone.addEventListener(evt,e=>{e.preventDefault();ui.dropzone.classList.remove('dragover')});
ui.dropzone.addEventListener('drop',e=>{if(e.dataTransfer?.files?.length)useFiles(e.dataTransfer.files);});
function pos(e) {const rect=ui.roiCanvas.getBoundingClientRect();return{x:Math.max(0,Math.min(1,(e.clientX-rect.left)/rect.width)),y:Math.max(0,Math.min(1,(e.clientY-rect.top)/rect.height))};}
ui.roiCanvas.addEventListener('pointerdown',e=>{if(!image||busy)return;pointerStart=pos(e);ui.roiCanvas.setPointerCapture(e.pointerId);});
ui.roiCanvas.addEventListener('pointermove',e=>{if(!pointerStart)return;const p=pos(e);roi=normalizeRoi({x0:pointerStart.x,y0:pointerStart.y,x1:p.x,y1:p.y});drawRoi();updateRoiNumbers();});
function finishDrag(e){if(!pointerStart)return;const end=pos(e);const start=pointerStart;pointerStart=null;
  if(Math.abs(end.x-start.x)<.006||Math.abs(end.y-start.y)<.006){roi={x0:Math.max(0,end.x-.10),y0:Math.max(0,end.y-.10),x1:Math.min(1,end.x+.10),y1:Math.min(1,end.y+.10)};}
  else roi=normalizeRoi({x0:start.x,x1:end.x,y0:start.y,y1:end.y});
  drawRoi();updateRoiNumbers();staleResults();setStatus('Region updated. Analyze the photographs to collect measurements.');
}
ui.roiCanvas.addEventListener('pointerup',finishDrag);
ui.roiCanvas.addEventListener('pointercancel',()=>{pointerStart=null;drawRoi();});
ui.centerRoi.addEventListener('click',()=>{roi={x0:.25,y0:.25,x1:.75,y1:.75};drawRoi();updateRoiNumbers();staleResults();});
ui.fullRoi.addEventListener('click',()=>{roi={x0:0,y0:0,x1:1,y1:1};drawRoi();updateRoiNumbers();staleResults();});
ui.channel.addEventListener('change',()=>{staleResults();if(image)setStatus('Sensor selection updated. Analyze again to collect measurements.');});
ui.analyzeBtn.addEventListener('click',()=>{
  if(busy||!image||!files.length)return;
  setBusy(true);rows=new Array(files.length).fill(null);renderRows();
  const requestId=++sequence;pendingAnalysis=requestId;
  ui.progressShell.hidden=false;ui.progressBar.style.width='0%';
  worker.postMessage({type:'analyze',requestId,files,roi:normalizeRoi(roi),channel:ui.channel.value});
  setStatus(`Analyzing ${files.length} file${files.length===1?'':'s'} using original RAW samples…`);
});
function renderRows(){
  ui.resultBody.innerHTML='';
  if(!rows.length){ui.resultBody.innerHTML='<tr><td colspan="6" class="empty-table">No measurements yet.</td></tr>';return;}
  rows.forEach((r,index)=>{
    const tr=document.createElement('tr');
    if(!r){tr.innerHTML=`<td class="file-cell">${escapeHTML(files[index].name)}</td><td colspan="5">Waiting for analysis…</td>`;}
    else if(r.error){tr.innerHTML=`<td class="file-cell">${escapeHTML(r.name)}</td><td colspan="5" class="saturation-warn">${escapeHTML(r.error)}</td>`;}
    else {
      tr.innerHTML=`<td class="file-cell">${escapeHTML(r.name)}</td><td class="exposure-cell"><input type="text" aria-label="Exposure time in seconds for ${escapeHTML(r.name)}" value="${exposureInputValue(r.overrideShutter ?? r.shutter)}" placeholder="seconds" title="Edit exposure time in seconds" /></td><td>${fmt(r.meanRaw)}</td><td><strong>${fmt(r.meanCorrected)}</strong></td><td>${r.sampleCount.toLocaleString()}</td><td class="${r.saturationPct !== null && r.saturationPct > 1 ? 'saturation-warn' : ''}">${percent(r.saturationPct)}</td>`;
      tr.querySelector('input').addEventListener('change',e=>{
        const value=Number(e.target.value.trim());
        if(e.target.value.trim()===''){r.overrideShutter=null;return;}
        if(!Number.isFinite(value)||value<=0){e.target.value=exposureInputValue(r.overrideShutter ?? r.shutter);setStatus('Exposure time must be a positive number of seconds.','error');return;}
        r.overrideShutter=value;setStatus('Exposure time changed. The edited value will be used in exports.');
      });
    }
    ui.resultBody.append(tr);
  });
  const good=rows.filter(x=>x&&!x.error).length;
  ui.resultsCount.textContent=`${good} of ${files.length} photos`;
  ui.exportBtn.disabled=ui.copyBtn.disabled=good===0;
  ui.footStatus.textContent=`${good} measurement${good!==1?'s':''}`;
}
function showQualityNotes(){
  const measured=rows.filter(x=>x&&!x.error);
  const notes=[];
  if(measured.length>1){
    const ref=measured[0];
    const mismatch=(field, tolerance=0)=>measured.some(x=>{
      if(!Number.isFinite(Number(x[field])) || !Number.isFinite(Number(ref[field])))return false;
      return Math.abs(Number(x[field])-Number(ref[field]))>tolerance;
    });
    if(mismatch('iso'))notes.push('ISO varies between photographs.');
    if(mismatch('aperture',.02))notes.push('Aperture varies between photographs.');
    if(measured.some(x=>x.width!==ref.width||x.height!==ref.height))notes.push('Image dimensions differ: confirm the selected region covers the same scene.');
    if(measured.some(x=>x.camera!==ref.camera))notes.push('The photographs were taken using different cameras.');
  }
  if(measured.some(x=>x.saturationCount>0))notes.push('Some measured sensor sites are near saturation; consider a less bright region.');
  ui.qualityNotes.hidden=!notes.length;
  ui.qualityNotes.textContent=notes.length ? `Check experimental controls: ${notes.join(' ')}` : '';
}

function cleanCSV(value){let text=String(value??''); if(/^[=+@\t\r]/.test(text))text="'"+text;return '"'+text.replace(/"/g,'""')+'"';}
function tableRecords(){
  const header=['File','Camera','Exposure (s)','Aperture f-number','ISO','Mean RAW (DN)','Mean minus black level (DN)','Mean black level (DN)','RAW standard deviation (DN)','Number of sites','Near-saturation (%)','Sensor sites','ROI x0 fraction','ROI y0 fraction','ROI x1 fraction','ROI y1 fraction','ROI width (pixels)','ROI height (pixels)','Image width (pixels)','Image height (pixels)','LibRaw version'];
  const r=normalizeRoi(roi);
  const data=rows.filter(x=>x&&!x.error).map(x=>[
    x.name,x.camera,x.overrideShutter ?? normalizedExposureSeconds(x.shutter) ?? '',x.aperture??'',x.iso??'',x.meanRaw,x.meanCorrected,x.meanBlackLevel,x.standardDeviation,x.sampleCount,x.saturationPct??'',x.channel,r.x0,r.y0,r.x1,r.y1,x.rect.width,x.rect.height,x.width,x.height,x.decoderVersion
  ]);
  return [header,...data];
}
ui.exportBtn.addEventListener('click',()=>{
  const csv=tableRecords().map(r=>r.map(cleanCSV).join(',')).join('\r\n');
  const blob=new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='raw_pixel_intensity_measurements.csv';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
});
ui.copyBtn.addEventListener('click',async()=>{
  try {await navigator.clipboard.writeText(tableRecords().map(row=>row.join('\t')).join('\n'));setStatus('Measurement table copied to clipboard.','success');}
  catch {setStatus('Clipboard access was blocked. Use Export CSV instead.','error');}
});
worker.addEventListener('message',e=>{
  const m=e.data;
  if(m.type==='preview' && m.requestId===pendingPreview) {
    image={meta:m.meta};drawPreview(m.preview);updateMeta(m.meta);setBusy(false);
    setStatus(`${files.length} RAW file${files.length===1?'':'s'} selected. Draw a region or use the centered selection, then analyze.`, 'success');
  } else if(m.type==='progress'&&m.requestId===pendingAnalysis){
    ui.progressBar.style.width=`${m.index/m.total*100}%`;
    setStatus(`Analyzing ${m.index+1} of ${m.total}: ${m.name}…`);
  } else if(m.type==='row'&&m.requestId===pendingAnalysis){
    rows[m.index]=m.row;renderRows();ui.progressBar.style.width=`${rows.filter(Boolean).length/files.length*100}%`;
  } else if(m.type==='complete'&&m.requestId===pendingAnalysis){
    setBusy(false);ui.progressBar.style.width='100%';
    const succeeded=rows.filter(r=>r&&!r.error).length;
    setStatus(`Analysis completed: ${succeeded} of ${m.total} files measured.${succeeded<m.total?' See error details in the results table.':''}`,succeeded?'success':'error');
    showQualityNotes();
  } else if(m.type==='error'&&(m.requestId===pendingPreview||m.requestId===pendingAnalysis)) {
    setBusy(false);setStatus(`RAW decoder error: ${m.message}`, 'error');
    if(m.requestId===pendingPreview){ui.imagePlaceholder.querySelector('strong').textContent='Unable to decode this RAW file';ui.imagePlaceholder.querySelector('small').textContent='Confirm lossless compressed RAW. The decoder build might need an update for Sony α7 V.';}
  }
});
worker.addEventListener('error',e=>{setBusy(false);setStatus(`The RAW processing worker failed: ${e.message || 'unknown error'}`,'error');});
