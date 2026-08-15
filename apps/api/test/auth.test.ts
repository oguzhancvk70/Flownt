import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";
import { resetDb } from "./helpers/reset-db";

describe("auth flow", () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await resetDb(app.prisma);
  });

  it("registers a new user and returns tokens", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/auth/register",
      payload: { email: "a@test.com", password: "password123", fullName: "A B" },
    });

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.accessToken).toBeTypeOf("string");
    expect(body.refreshToken).toBeTypeOf("string");
    expect(body.user.email).toBe("a@test.com");
  });

  it("rejects duplicate email registration", async () => {
    await app.inject({
      method: "POST",
      url: "/auth/register",
      payload: { email: "dup@test.com", password: "password123", fullName: "A" },
    });

    const res = await app.inject({
      method: "POST",
      url: "/auth/register",
      payload: { email: "dup@test.com", password: "password123", fullName: "B" },
    });

    expect(res.statusCode).toBe(409);
  });

  it("logs in with correct credentials and rejects wrong password", async () => {
    await app.inject({
      method: "POST",
      url: "/auth/register",
      payload: { email: "login@test.com", password: "correct-password", fullName: "C" },
    });

    const good = await app.inject({
      method: "POST",
      url: "/auth/login",
      payload: { email: "login@test.com", password: "correct-password" },
    });
    expect(good.statusCode).toBe(200);

    const bad = await app.inject({
      method: "POST",
      url: "/auth/login",
      payload: { email: "login@test.com", password: "wrong-password" },
    });
    expect(bad.statusCode).toBe(401);
  });

  it("rejects access to /auth/me without a token and accepts with a valid one", async () => {
    const noAuth = await app.inject({ method: "GET", url: "/auth/me" });
    expect(noAuth.statusCode).toBe(401);

    const reg = await app.inject({
      method: "POST",
      url: "/auth/register",
      payload: { email: "me@test.com", password: "password123", fullName: "D" },
    });
    const { accessToken } = reg.json();

    const withAuth = await app.inject({
      method: "GET",
      url: "/auth/me",
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(withAuth.statusCode).toBe(200);
    expect(withAuth.json().user.email).toBe("me@test.com");
  });

  it("rotates the refresh token and rejects reuse of the old one", async () => {
    const reg = await app.inject({
      method: "POST",
      url: "/auth/register",
      payload: { email: "refresh@test.com", password: "password123", fullName: "E" },
    });
    const { refreshToken } = reg.json();

    const refreshed = await app.inject({ method: "POST", url: "/auth/refresh", payload: { refreshToken } });
    expect(refreshed.statusCode).toBe(200);
    expect(refreshed.json().refreshToken).not.toBe(refreshToken);

    const reused = await app.inject({ method: "POST", url: "/auth/refresh", payload: { refreshToken } });
    expect(reused.statusCode).toBe(401);
  });

  it("logs out and invalidates the refresh token", async () => {
    const reg = await app.inject({
      method: "POST",
      url: "/auth/register",
      payload: { email: "logout@test.com", password: "password123", fullName: "F" },
    });
    const { refreshToken } = reg.json();

    const logout = await app.inject({ method: "POST", url: "/auth/logout", payload: { refreshToken } });
    expect(logout.statusCode).toBe(204);

    const tryRefresh = await app.inject({ method: "POST", url: "/auth/refresh", payload: { refreshToken } });
    expect(tryRefresh.statusCode).toBe(401);
  });
});
