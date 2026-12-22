#!/usr/bin/env node
const { runCli } = require('@3mo.tony/unc.js/dist/cli')

const [node, script, ...args] = process.argv
runCli([node, script, 'init', ...args])
