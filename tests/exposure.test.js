import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizedExposureSeconds,exposureInputValue} from '../src/exposure.js';

test('corrects Sony 1/25 floating-point metadata',()=>{
  assert.equal(normalizedExposureSeconds(0.039999999105),.04);
  assert.equal(exposureInputValue(0.039999999105),.04);
});
test('handles typical fast shutter speeds',()=>{
  assert.equal(normalizedExposureSeconds(0.000125000005),1/8000);
  assert.equal(normalizedExposureSeconds(0.00400000019),1/250);
});
test('preserves slow exposures and rejects invalid inputs',()=>{
  assert.equal(normalizedExposureSeconds(1.3),1.3);
  assert.equal(normalizedExposureSeconds(null),null);
  assert.equal(normalizedExposureSeconds(0),null);
});
