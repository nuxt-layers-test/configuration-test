import { randomBytes } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const path = fileURLToPath(new URL('../.env.configuration-test', import.meta.url))
try {
  writeFileSync(path, 'CONFIGURATION_TEST_TOKEN=' + randomBytes(32).toString('hex') + '\n', { flag: 'wx', mode: 0o600 })
  console.log('Local Configuration acceptance session created.')
} catch (error) {
  if (error.code !== 'EEXIST') throw error
  if (!/^CONFIGURATION_TEST_TOKEN=[a-f0-9]{64}\r?\n?$/.test(readFileSync(path, 'utf8'))) throw new Error('Invalid existing .env.configuration-test; stop the server before removing it and initialising again.')
  console.log('Existing local Configuration acceptance session retained.')
}
console.log('The session file is Git-ignored. Do not share it.')
