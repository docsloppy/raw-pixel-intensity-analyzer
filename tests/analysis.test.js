import test from 'node:test';
import assert from 'node:assert/strict';
import {measureRaw,rectForImage,createRawPreview} from '../src/analysis.js';
const color=(r,c)=>[ [0,1], [3,2] ][r%2][c%2];
test('green mosaic sites: linear RAW mean and per-channel black offset',()=>{
 const pixels=new Uint16Array([
   100,300,100,300,
   300,100,300,100,
   100,300,100,300,
   300,100,300,100
 ]);
 const stats=measureRaw({pixels,rawWidth:4,rawHeight:4,marginLeft:0,marginTop:0,width:4,height:4,roi:{x0:0,y0:0,x1:1,y1:1},channel:'green',colorAt:color,blackAt:()=>100,maxAt:()=>16383});
 assert.equal(stats.sampleCount,8);
 assert.equal(stats.meanRaw,300);
 assert.equal(stats.meanCorrected,200);
 assert.equal(stats.meanBlackLevel,100);
 assert.equal(stats.saturationPct,0);
});
test('whole mosaic average uses red, blue and green sites',()=>{
 const stats=measureRaw({pixels:new Uint16Array([100,200,300,400]),rawWidth:2,rawHeight:2,marginLeft:0,marginTop:0,width:2,height:2,roi:{x0:0,y0:0,x1:1,y1:1},channel:'all',colorAt:color,blackAt:()=>0,maxAt:()=>16383});
 assert.equal(stats.sampleCount,4);assert.equal(stats.meanRaw,250);
});
test('margins and ROI crop address correct pixels',()=>{
 const p=new Uint16Array(36).fill(1);
 // 6x6 raw, active 4x4 at (1,1); top-left active site (1,1) is green? bayer index 2, all mode.
 p[1*6+1]=777;
 const stats=measureRaw({pixels:p,rawWidth:6,rawHeight:6,marginLeft:1,marginTop:1,width:4,height:4,roi:{x0:0,y0:0,x1:.25,y1:.25},channel:'all',colorAt:color,blackAt:()=>0,maxAt:()=>16383});
 assert.equal(stats.sampleCount,1);assert.equal(stats.meanRaw,777);
});
test('saturation and negative black-corrected values are reported, not clipped',()=>{
 const stats=measureRaw({pixels:new Uint16Array([10,1000,200,100]),rawWidth:2,rawHeight:2,marginLeft:0,marginTop:0,width:2,height:2,roi:{x0:0,y0:0,x1:1,y1:1},channel:'all',colorAt:color,blackAt:()=>150,maxAt:()=>1000});
 assert.equal(stats.sampleCount,4);assert.equal(stats.saturationPct,25);assert.equal(stats.meanCorrected,177.5);
});
test('preview is display-only and does not change input sample buffer',()=>{
 const pixels=new Uint16Array([100,200,300,400]);const before=[...pixels];
 const preview=createRawPreview({pixels,rawWidth:2,rawHeight:2,marginLeft:0,marginTop:0,width:2,height:2,colorAt:color,blackAt:()=>0});
 assert.equal(preview.width,2);assert.equal(preview.rgba.length,16);assert.deepEqual([...pixels],before);
});
test('normalized ROI maps to valid non-empty pixel rectangle',()=>{
 assert.deepEqual(rectForImage({x0:.5,x1:.5,y0:.7,y1:.7},100,100),{x0:50,x1:51,y0:70,y1:71,width:1,height:1});
});
