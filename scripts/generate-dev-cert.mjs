// Creates a local certificate authority (CA) and a server certificate for `pnpm dev:https`,
// valid for localhost and this PC's LAN IPs. Needs openssl (included with Git for Windows).
//
//   pnpm cert:generate                 create, or re-issue the server certificate (e.g. new IP)
//   pnpm cert:generate 10.0.0.25       also cover an extra IP or hostname
//
// The CA is reused once it exists, so devices that already trust it stay trusted.
// Everything is written to ./certs, which is git-ignored. Never share the .key files.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import net from 'node:net'
import os from 'node:os'

const openssl = [
  process.env.OPENSSL_BIN,
  'openssl',
  'C:\\Program Files\\Git\\usr\\bin\\openssl.exe',
].find((bin) => {
  if (!bin) return false
  try {
    execFileSync(bin, ['version'], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
})
if (!openssl) {
  console.error('openssl was not found. Install Git for Windows or set OPENSSL_BIN.')
  process.exit(1)
}

mkdirSync('certs', { recursive: true })
const run = (args) => execFileSync(openssl, args, { cwd: 'certs', stdio: 'pipe' })

const lanIps = Object.values(os.networkInterfaces())
  .flat()
  .filter((a) => a.family === 'IPv4' && !a.internal)
  .map((a) => a.address)
const extra = process.argv.slice(2)
const altNames = [
  'DNS:localhost',
  `DNS:${os.hostname()}`,
  ...['127.0.0.1', ...lanIps].map((ip) => `IP:${ip}`),
  ...extra.map((name) => `${net.isIP(name) ? 'IP' : 'DNS'}:${name}`),
].join(',')

if (!existsSync('certs/hrms-dev-ca.crt') || !existsSync('certs/hrms-dev-ca.key')) {
  writeFileSync(
    'certs/ca.cnf',
    `[req]
distinguished_name = dn
x509_extensions = v3_ca
prompt = no
[dn]
CN = HRMS Local Development CA
[v3_ca]
basicConstraints = critical, CA:TRUE, pathlen:0
keyUsage = critical, keyCertSign, cRLSign
subjectKeyIdentifier = hash
`,
  )
  run(['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-sha256', '-days', '3650',
    '-keyout', 'hrms-dev-ca.key', '-out', 'hrms-dev-ca.crt', '-config', 'ca.cnf'])
}

writeFileSync(
  'certs/server.cnf',
  `[req]
distinguished_name = dn
prompt = no
[dn]
CN = HRMS dev server
[ext]
basicConstraints = critical, CA:FALSE
keyUsage = critical, digitalSignature, keyEncipherment
extendedKeyUsage = serverAuth
subjectAltName = ${altNames}
`,
)
run(['req', '-new', '-newkey', 'rsa:2048', '-nodes', '-keyout', 'dev.key', '-out', 'dev.csr',
  '-config', 'server.cnf'])
run(['x509', '-req', '-in', 'dev.csr', '-CA', 'hrms-dev-ca.crt', '-CAkey', 'hrms-dev-ca.key',
  '-CAcreateserial', '-out', 'dev.crt', '-days', '825', '-sha256',
  '-extfile', 'server.cnf', '-extensions', 'ext'])
for (const f of ['dev.csr', 'ca.cnf', 'server.cnf', 'hrms-dev-ca.srl']) rmSync(`certs/${f}`, { force: true })

console.log(`Certificate created for: ${altNames}`)
console.log('Trust certs/hrms-dev-ca.crt on each device (this PC: pnpm cert:trust).')
