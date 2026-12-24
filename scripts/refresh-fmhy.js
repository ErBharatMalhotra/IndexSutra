import { refreshFmhy } from '../src/fmhy.js';
const index = await refreshFmhy();
console.log('Local FMHY explorer: ' + index.groups.length + ' sections, ' +
  index.groups.reduce((n,g) => n + g.resources.length, 0) + ' links. Revision ' + index.revision);
