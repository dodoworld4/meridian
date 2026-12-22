const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const vm = require("node:vm");

const code = ts.transpileModule(fs.readFileSync("src/app/api/auth/login/route.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, target: ts.ScriptTarget.ES2022 },
}).outputText;

const counts = new Map();
const noLimit = { ok: true, retryAfter: 0, remaining: 0 };
const mocks = {
  "next/server": { NextRequest: class {}, NextResponse: { json: (body, options) => ({ body, options }) } },
  "@/lib/db": { db: {
    user: {
      findUnique: async ({ where }) => ({ id: "u1", email: where.email, passwordHash: "hash", blockedAt: null, tokenVersion: 1 }),
      update: async () => ({}),
    },
  } },
  "@/lib/auth": { verifyPassword: () => false, setSessionCookie: res => res, publicUser: u => u },
  "@/lib/validation": { loginSchema: {}, parseBody: async req => ({ ok: true, data: req }) },
  "@/lib/rate-limit-durable": {
    durableGuard: async () => null,
    hitDurable: async (key, opts) => {
      const count = (counts.get(key) || 0) + 1;
      counts.set(key, count);
      return count <= opts.max ? { ok: true, retryAfter: 0, remaining: opts.max - count } : { ok: false, retryAfter: 600, remaining: 0 };
    },
    peekDurable: async (key, opts) => {
      const count = counts.get(key) || 0;
      return count < opts.max ? { ok: true, retryAfter: 0, remaining: opts.max - count } : { ok: false, retryAfter: 600, remaining: 0 };
    },
    clearDurable: async key => { counts.delete(key); },
    hashIdentifier: value => "h:" + value,
  },
  "@/lib/rate-limit": { clientIp: req => req.ip },
  "@/lib/audit": { logAudit: async () => {}, AUDIT: { LOGIN_FAILED: "failed", LOGIN_RATE_LIMITED: "limited", LOGIN_SUCCESS: "success" } },
};
const mod = { exports: {} };
vm.runInNewContext(code, { module: mod, exports: mod.exports, require: n => mocks[n] || require(n), console });

test("failures from one IP lock that IP without locking the account for everyone", async () => {
  const attempt = ip => mod.exports.POST({ email: "victim@example.com", password: "wrong", ip });
  for (let i = 0; i < 8; i++) {
    assert.equal((await attempt("198.51.100.7")).options.status, 401);
  }
  assert.equal((await attempt("198.51.100.7")).options.status, 429);
  const other = await attempt("203.0.113.9");
  assert.equal(other.options.status, 401);
  assert.equal(counts.get("d:login-fail:acct:h:victim@example.com:ip:203.0.113.9"), 1);
  assert.equal(counts.get("d:login-fail:acct:h:victim@example.com"), 9);
});
