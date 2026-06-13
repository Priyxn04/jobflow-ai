// CJS resolver hook: rewrites "@/..." -> apps/web/... before Node resolves it.
const Module = require('module');
const path = require('path');

const webRoot = path.resolve(__dirname, '../web');
const orig = Module._resolveFilename;

Module._resolveFilename = function (request, parent, isMain, options) {
  if (request === '@' || request.startsWith('@/')) {
    const rest = request === '@' ? '' : request.slice(2);
    request = path.join(webRoot, rest);
  }
  return orig.call(this, request, parent, isMain, options);
};
