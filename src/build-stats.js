import { readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';

export function createBuildStats() {
  const groups = {};
  function record(path, bytes) {
    const group = path.includes('/') ? path.split('/')[0] : 'root';
    groups[group] ||= {files:0,bytes:0};
    groups[group].files++;
    groups[group].bytes += bytes;
  }
  function report() {
    const total = Object.values(groups).reduce((a,g) => ({files:a.files+g.files,bytes:a.bytes+g.bytes}),{files:0,bytes:0});
    return {version:1,...total,groups};
  }
  return {record,report};
}

// Copied directories are not written through the generated-file writer.
export async function recordCopiedFiles(stats, root, prefix) {
  for (const item of await readdir(root,{withFileTypes:true})) {
    const path = join(root,item.name), relative = prefix ? prefix + '/' + item.name : item.name;
    if (item.isDirectory()) await recordCopiedFiles(stats,path,relative);
    else if (item.isFile()) stats.record(relative,(await stat(path)).size);
  }
}
