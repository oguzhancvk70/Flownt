import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";
import { resetDb } from "./helpers/reset-db";

describe("multi-company tenant isolation", () => {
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

  async function registerAndLogin(email: string) {
    const res = await app.inject({
      method: "POST",
      url: "/auth/register",
      payload: { email, password: "password123", fullName: email },
    });
    return res.json() as { accessToken: string; user: { id: string; email: string } };
  }

  it("creates a company and makes the creator its OWNER", async () => {
    const owner = await registerAndLogin("owner@test.com");

    const res = await app.inject({
      method: "POST",
      url: "/companies",
      headers: { authorization: `Bearer ${owner.accessToken}` },
      payload: { name: "Acme", functionalCurrency: "USD" },
    });

    expect(res.statusCode).toBe(201);
    const company = res.json();
    expect(company.memberships[0].role).toBe("OWNER");
  });

  it("denies non-members access to a company's member list, allows members", async () => {
    const owner = await registerAndLogin("owner2@test.com");
    const outsider = await registerAndLogin("outsider@test.com");

    const companyRes = await app.inject({
      method: "POST",
      url: "/companies",
      headers: { authorization: `Bearer ${owner.accessToken}` },
      payload: { name: "Acme2", functionalCurrency: "USD" },
    });
    const companyId = companyRes.json().id;

    const asOutsider = await app.inject({
      method: "GET",
      url: `/companies/${companyId}/members`,
      headers: { authorization: `Bearer ${outsider.accessToken}` },
    });
    expect(asOutsider.statusCode).toBe(403);

    const asOwner = await app.inject({
      method: "GET",
      url: `/companies/${companyId}/members`,
      headers: { authorization: `Bearer ${owner.accessToken}` },
    });
    expect(asOwner.statusCode).toBe(200);
    expect(asOwner.json()).toHaveLength(1);
  });

  it("allows ADMIN+ to add members but denies a VIEWER from doing so", async () => {
    const owner = await registerAndLogin("owner3@test.com");
    const viewer = await registerAndLogin("viewer3@test.com");

    const companyRes = await app.inject({
      method: "POST",
      url: "/companies",
      headers: { authorization: `Bearer ${owner.accessToken}` },
      payload: { name: "Acme3", functionalCurrency: "USD" },
    });
    const companyId = companyRes.json().id;

    const addViewer = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/members`,
      headers: { authorization: `Bearer ${owner.accessToken}` },
      payload: { email: "viewer3@test.com", role: "VIEWER" },
    });
    expect(addViewer.statusCode).toBe(201);

    const asViewer = await app.inject({
      method: "POST",
      url: `/companies/${companyId}/members`,
      headers: { authorization: `Bearer ${viewer.accessToken}` },
      payload: { email: "someone-else@test.com", role: "VIEWER" },
    });
    expect(asViewer.statusCode).toBe(403);
  });
});
