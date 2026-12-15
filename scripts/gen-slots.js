'use strict';
// Re-creates lib/slots.json from the pictures in public/slots (same numbering as the old server: sorted by file name).
// Vercel runs this automatically on every deploy (see "buildCommand" in vercel.json).   Run: node scripts/gen-slots.js
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'public', 'slots'), files = {};
let list = [];
try { list = fs.readdirSync(dir).filter(f => /\.(png|jpe?g|webp|gif|avif)$/i.test(f)).sort(); } catch {}
list.forEach((f, i) => { files[i + 1] = 'slots/' + f; });
fs.writeFileSync(path.join(__dirname, '..', 'lib', 'slots.json'), JSON.stringify({ files }));
console.log('wrote lib/slots.json with ' + list.length + ' slots');
