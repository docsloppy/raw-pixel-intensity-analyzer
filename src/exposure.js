/** Normalize the floating-point shutter seconds supplied by RAW metadata.
 * Shutter speeds like 1/25 may be stored as 0.039999999105.
 * Normalize near-exact reciprocal integers for student-readable data. */
export function normalizedExposureSeconds(t){
  if(t === null || t === undefined || t === '')return null;
  const n=Number(t);
  if(!Number.isFinite(n) || n<=0)return null;
  const inverse=1/n;
  const reciprocal=Math.round(inverse);
  if(reciprocal>=2 && Math.abs(inverse-reciprocal)/reciprocal<0.0001){
    return 1/reciprocal;
  }
  // Enough decimals for 1/8000 s, without display noise.
  return Number(n.toFixed(n<0.001 ? 9 : 7));
}
export function exposureInputValue(t){
  return normalizedExposureSeconds(t) ?? '';
}
