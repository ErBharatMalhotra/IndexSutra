export function assertSnapshotCount(label,current,previous,minimum,retained=0.95) {
  if(!Number.isSafeInteger(current) || current<minimum ||
     (Number.isSafeInteger(previous) && previous>0 && current<previous*retained))
    throw Error('Incomplete '+label+' snapshot: '+current+' (previous '+(previous ?? 'unknown')+')');
}
