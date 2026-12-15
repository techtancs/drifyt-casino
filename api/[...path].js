'use strict';
// Vercel serverless entry point: every /api/... request lands here and is routed by lib/app.js.
const { handle } = require('../lib/app');
module.exports = (req, res) => handle(req, res);
