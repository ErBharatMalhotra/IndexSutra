import { loadCatalog } from '../src/catalog.js';
import { coverage } from '../src/coverage.js';
console.log(JSON.stringify(coverage(await loadCatalog()),null,2));
