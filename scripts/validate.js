import { loadCatalog } from '../src/catalog.js';
try {
  const entries = await loadCatalog();
  console.log('Validated ' + entries.length + ' resources.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
