// Second test server: it builds its own copy of Cesium from the patched source files.
// The first server (port 4173) keeps the copy that it built from the untouched files.
export default { cacheDir: 'node_modules/.vite-patched' }
