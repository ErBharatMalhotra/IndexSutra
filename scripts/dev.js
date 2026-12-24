import './build.js';
process.env.INDEXSUTRA_FMHY_REFRESH ??= '1';
await import('./serve.js');
