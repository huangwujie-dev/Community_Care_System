// 校验「所有 Controller 端点是否都在 ApiSecurityPolicy 登记」——默认拒绝模型的安全网
const fs = require('fs')
const path = require('path')

const ROOT = process.cwd()
const POLICY = 'server/care-common/src/main/java/com/care/common/security/ApiSecurityPolicy.java'

// 1) 解析策略表
const policySrc = fs.readFileSync(POLICY, 'utf8')
const rules = []
const ruleRe = /rule\(\s*"([^"]+)"\s*,\s*"([^"]+)"\s*,/g
let m
while ((m = ruleRe.exec(policySrc)) !== null) {
  rules.push({ method: m[1], pattern: m[2] })
}

function patternToRegex(p) {
  const escaped = p.replace(/[.+^$()|[\]\\]/g, '\\$&')
  const withVars = escaped.replace(/\{[^/}]+\}/g, '[^/]+')
  return new RegExp('^' + withVars + '$')
}
const compiled = rules.map((r) => ({ method: r.method, re: patternToRegex(r.pattern), pattern: r.pattern }))

function isDeclared(method, fullPath) {
  return compiled.some((r) => (r.method === '*' || r.method === method) && r.re.test(fullPath))
}

// 2) 遍历所有 Controller
function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name)
    const st = fs.statSync(p)
    if (st.isDirectory()) {
      if (['target', 'node_modules', '.git'].includes(name)) continue
      walk(p, out)
    } else if (name.endsWith('Controller.java')) {
      out.push(p)
    }
  }
  return out
}

const controllers = walk(path.join(ROOT, 'server'))
const missing = []
const covered = []
const seen = new Set()

for (const file of controllers) {
  const src = fs.readFileSync(file, 'utf8')
  const classPrefixMatch = src.match(/@RequestMapping\(\s*"([^"]*)"\s*\)/)
  const classPrefix = classPrefixMatch ? classPrefixMatch[1] : ''
  const hasClassRole = /@RequireRole\([^)]*\)\s*(?:\r?\n)?(?:@[A-Za-z]+\s*)*public\s+class/.test(src)

  // 逐方法扫描：找到映射注解，向后看紧邻的注解块里有没有 @RequireRole
  const methodRe = /@(Get|Post|Put|Delete)Mapping\(\s*(?:value\s*=\s*)?"([^"]*)"\s*\)([\s\S]{0,400}?)(public\s+[^\n{]+)/g
  let mm
  while ((mm = methodRe.exec(src)) !== null) {
    const verb = mm[1].toUpperCase()
    const sub = mm[2]
    const annotationBlock = mm[3]
    const fullPath = (classPrefix + sub).replace(/\/+/g, '/')
    const key = verb + ' ' + fullPath
    if (seen.has(key)) continue
    seen.add(key)
    if (hasClassRole || /@RequireRole\s*\(/.test(annotationBlock)) {
      covered.push(key + '  [注解]')
    } else if (isDeclared(verb, fullPath)) {
      covered.push(key + '  [策略表]')
    } else {
      missing.push(key + '  <- ' + path.basename(file))
    }
  }
}

console.log('策略表规则数:', rules.length)
console.log('扫描到端点:', seen.size)
console.log('已覆盖:', covered.length)
console.log('未覆盖:', missing.length)
if (missing.length) {
  console.log('\n=== 未登记（运行时会 403）===')
  missing.forEach((x) => console.log('  ' + x))
} else {
  console.log('\n✅ 所有端点均已登记访问策略')
}
