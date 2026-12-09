'use strict'

const { execFileSync } = require('child_process')
const fs = require('fs')
const path = require('path')

const root = path.join(__dirname, '..')
const distDir = path.join(root, 'dist')
const version = require(path.join(root, 'package.json')).version
const outDir = path.join(root, 'release')
const zipPath = path.join(outDir, `mock-configuration-web-${version}.zip`)

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  console.error('未找到 dist/index.html，请先执行构建。')
  process.exit(1)
}

// 部署包与页面同目录提供接口，不再写死后端地址。本地 npm run serve 仍使用 public/config.local.js。
const prodConfig = `(function () {
  var path = window.location.pathname || '/'
  var end = path.lastIndexOf('/')
  var dir = end >= 0 ? path.substring(0, end + 1) : '/'
  window.LOCAL_CONFIG = {
    API_HOME: dir,
    API_ONE: ''
  }
})()
`
fs.writeFileSync(path.join(distDir, 'config.local.js'), prodConfig, 'utf8')

fs.mkdirSync(outDir, { recursive: true })
if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath)

execFileSync('tar', ['-a', '-c', '-f', zipPath, '-C', distDir, '.'], {
  stdio: 'inherit'
})

const backendWeb = path.resolve(root, '../Mock/trade-mock/web')
fs.rmSync(backendWeb, { recursive: true, force: true })
fs.cpSync(distDir, backendWeb, { recursive: true })
console.log(`已同步到后端发布目录：${backendWeb}`)

const size = fs.statSync(zipPath).size
console.log(`Web 包已生成：${zipPath}（${(size / 1024 / 1024).toFixed(2)} MB）`)
