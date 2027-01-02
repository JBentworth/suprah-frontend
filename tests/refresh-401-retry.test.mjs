import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";

function loadLib(name) {
  const filename = fileURLToPath(new URL(`../src/lib/${name}.ts`, import.meta.url));
  const { outputText } = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const cjs = { exports: {} };
  const requireLib = (specifier) => {
    if (specifier.startsWith("@/lib/")) return loadLib(specifier.replace(/^@\/lib\//, ""));
    throw new Error(`Unexpected import ${specifier}`);
  };
  new Function("exports", "require", "module", outputText)(cjs.exports, requireLib, cjs);
  return cjs.exports;
}

const session = loadLib("auth-session");
const apiClient = fs.readFileSync(new URL("../src/lib/api-client.ts", import.meta.url), "utf8");

function unauthorized(message = "Invalid refresh token") {
  const error = new Error(message);
  error.response = { status: 401, data: { message } };
  return error;
}

function axiosMock(handler) {
  const calls = [];
  const post = async (body) => {
    calls.push({ ...body });
    return handler(body, calls.length);
  };
  return { calls, post };
}

async function renewOrSignOut(options) {
  let signedOut = 0;
  try {
    const response = await session.refreshWithUnauthorizedRetry({
      waitMs: 0,
      sleep: async () => {},
      ...options,
    });
    return { response, signedOut };
  } catch (error) {
    if (session.shouldClearSessionOnRefreshError(error)) signedOut += 1;
    return { error, signedOut };
  }
}

test("a stale body token retries cookie-only and keeps the session", async () => {
  let storedRefresh = "stale-refresh";
  const { calls, post } = axiosMock(async (body) => {
    if (body.refreshToken === "stale-refresh") throw unauthorized();
    if (!body.refreshToken) {
      return {
        data: {
          data: {
            accessToken: "fresh-access",
            refreshToken: "fresh-refresh",
          },
        },
      };
    }
    throw unauthorized();
  });

  const result = await renewOrSignOut({
    readRefreshToken: () => storedRefresh,
    post,
  });

  assert.equal(result.signedOut, 0);
  assert.equal(result.response.data.data.accessToken, "fresh-access");
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[0], { refreshToken: "stale-refresh" });
  assert.deepEqual(calls[1], {});
});

test("cookie and body both invalid signs the user out exactly once", async () => {
  const { calls, post } = axiosMock(async () => {
    throw unauthorized();
  });

  const result = await renewOrSignOut({
    readRefreshToken: () => "stale-refresh",
    post,
  });

  assert.equal(calls.length, 2);
  assert.deepEqual(calls[1], {});
  assert.equal(result.signedOut, 1);
  assert.equal(session.shouldClearSessionOnRefreshError(result.error), true);
});

test("a failed refresh retries once and cannot loop", async () => {
  const { calls, post } = axiosMock(async () => {
    throw unauthorized();
  });

  await assert.rejects(
    () =>
      session.refreshWithUnauthorizedRetry({
        readRefreshToken: () => "stale-refresh",
        post,
        waitMs: 0,
        sleep: async () => {},
      }),
    /Invalid refresh token/,
  );
  assert.equal(calls.length, 2);
});

test("another browser rotating the cookie recovers on the cookie-only retry", async () => {
  const { calls, post } = axiosMock(async (body, attempt) => {
    if (attempt === 1) {
      assert.equal(body.refreshToken, "browser-a-stale");
      throw unauthorized();
    }
    assert.deepEqual(body, {});
    return {
      status: 200,
      data: {
        data: {
          accessToken: "cookie-access",
          refreshToken: "cookie-refresh",
        },
      },
    };
  });

  const result = await renewOrSignOut({
    readRefreshToken: () => "browser-a-stale",
    post,
  });

  assert.equal(result.signedOut, 0);
  assert.equal(result.response.status, 200);
  assert.equal(result.response.data.data.accessToken, "cookie-access");
  assert.equal(calls.length, 2);
});

test("a newer stored refresh token is used on retry when it changed", async () => {
  let storedRefresh = "stale-refresh";
  const { calls, post } = axiosMock(async (body) => {
    if (body.refreshToken === "newer-refresh") {
      return { data: { data: { accessToken: "sibling-access" } } };
    }
    throw unauthorized();
  });

  const result = await renewOrSignOut({
    readRefreshToken: () => storedRefresh,
    post,
    sleep: async () => {
      storedRefresh = "newer-refresh";
    },
  });

  assert.equal(result.signedOut, 0);
  assert.deepEqual(calls[1], { refreshToken: "newer-refresh" });
});

test("api client keeps the cross-tab lock and does not logout before the retry", () => {
  assert.match(apiClient, /withCrossTabRefreshLock/);
  assert.match(apiClient, /refreshWithUnauthorizedRetry/);
  assert.match(apiClient, /freshSiblingAccessToken/);
  const refreshFn = apiClient.slice(apiClient.indexOf("refreshTokens()"));
  const interceptorLogout = apiClient.indexOf("broadcastLogout()");
  const refreshRetry = apiClient.indexOf("refreshWithUnauthorizedRetry");
  assert.ok(refreshRetry > 0);
  assert.ok(interceptorLogout > 0);
  assert.match(refreshFn, /refreshWithUnauthorizedRetry/);
  assert.match(apiClient, /shouldSignOutAfterRefreshRetry/);
});

test("a refresh 401 is a dead session only after the retry fails", () => {
  const unauthorizedError = unauthorized();
  assert.equal(
    session.shouldSignOutAfterRefreshRetry({ retryFailed: false, error: unauthorizedError }),
    false,
  );
  assert.equal(
    session.shouldSignOutAfterRefreshRetry({ retryFailed: true, error: unauthorizedError }),
    true,
  );
  assert.equal(
    session.shouldSignOutAfterRefreshRetry({
      retryFailed: true,
      error: { response: { status: 503 } },
    }),
    false,
  );
});

test("the retry never resends the refresh token that just failed", async () => {
  const { calls, post } = axiosMock(async () => {
    throw unauthorized();
  });

  await assert.rejects(
    () =>
      session.refreshWithUnauthorizedRetry({
        readRefreshToken: () => "already-rotated",
        post,
        waitMs: 0,
        sleep: async () => {},
      }),
    /Invalid refresh token/,
  );

  assert.equal(calls.length, 2);
  assert.deepEqual(calls[0], { refreshToken: "already-rotated" });
  assert.deepEqual(calls[1], {});
  assert.notDeepEqual(calls[1], calls[0]);
});

test("a cookie-only 401 retries with the latest stored refresh token", async () => {
  let storedRefresh = null;
  const { calls, post } = axiosMock(async (body) => {
    if (body.refreshToken === "fresh-stored") {
      return { data: { data: { accessToken: "stored-access" } } };
    }
    throw unauthorized();
  });

  const result = await renewOrSignOut({
    readRefreshToken: () => storedRefresh,
    post,
    sleep: async () => {
      storedRefresh = "fresh-stored";
    },
  });

  assert.equal(result.signedOut, 0);
  assert.deepEqual(calls[0], {});
  assert.deepEqual(calls[1], { refreshToken: "fresh-stored" });
});

test("network and 5xx refresh failures do not retry as a logout", async () => {
  for (const failure of [
    Object.assign(new Error("Network Error"), { code: "ERR_NETWORK" }),
    Object.assign(new Error("timeout"), { code: "ECONNABORTED" }),
    Object.assign(new Error("server"), { response: { status: 503 } }),
  ]) {
    const { calls, post } = axiosMock(async () => {
      throw failure;
    });
    const result = await renewOrSignOut({
      readRefreshToken: () => "current-refresh",
      post,
    });
    assert.equal(calls.length, 1);
    assert.equal(result.signedOut, 0);
    assert.equal(session.shouldClearSessionOnRefreshError(result.error), false);
  }
});

test("password, verify, and passkey logins persist or clear the stored refresh token", () => {
  const authProvider = fs.readFileSync(new URL("../src/providers/AuthProvider.tsx", import.meta.url), "utf8");
  const signInForm = fs.readFileSync(new URL("../src/components/auth/SignInForm.tsx", import.meta.url), "utf8");
  const passkeyLib = fs.readFileSync(new URL("../src/lib/passkey.ts", import.meta.url), "utf8");

  assert.match(authProvider, /persistLoginRefreshToken\(response\.data\)/);
  assert.match(authProvider, /\/api\/auth\/login/);
  assert.match(authProvider, /\/api\/auth\/verify-email/);
  assert.match(signInForm, /persistLoginRefreshToken\(result\)/);
  assert.match(passkeyLib, /extractRefreshToken\(verifyResponse\.data\)/);
});

test("login persistence keeps a returned refresh token and drops a leftover one", () => {
  const store = new Map();
  globalThis.window = globalThis;
  globalThis.localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
  };

  session.persistRefreshToken("previous-session");
  assert.equal(
    session.persistLoginRefreshToken({
      data: { accessToken: "access", refreshToken: "login-refresh" },
    }),
    "login-refresh",
  );
  assert.equal(session.readPersistedRefreshToken(), "login-refresh");

  session.persistRefreshToken("leftover-refresh");
  assert.equal(
    session.persistLoginRefreshToken({ data: { accessToken: "access-only" } }),
    null,
  );
  assert.equal(session.readPersistedRefreshToken(), null);
});
