import type { FastifyInstance } from "fastify";

interface SetupCompanyResult {
  accessToken: string;
  userId: string;
  companyId: string;
  accountsByCode: Record<string, string>;
  fiscalPeriodId: string;
}

// Faz 3+ testleri, üzerinde çalışacakları hazır bir şirket + hesap planı +
// açık mali dönem ister. Bu yardımcı fonksiyon tekrarlanan kurulum kodunu
// tek bir yerde toplar.
export async function setupCompany(
  app: FastifyInstance,
  opts: { email?: string; companyName?: string } = {},
): Promise<SetupCompanyResult> {
  const email = opts.email ?? `owner-${Math.random().toString(36).slice(2)}@test.com`;

  const reg = await app.inject({
    method: "POST",
    url: "/auth/register",
    payload: { email, password: "password123", fullName: "Test Owner" },
  });
  const { accessToken, user } = reg.json();

  const companyRes = await app.inject({
    method: "POST",
    url: "/companies",
    headers: { authorization: `Bearer ${accessToken}` },
    payload: { name: opts.companyName ?? "Test Co", functionalCurrency: "USD" },
  });
  const companyId = companyRes.json().id;

  const accountsRes = await app.inject({
    method: "POST",
    url: `/companies/${companyId}/accounts/seed-defaults`,
    headers: { authorization: `Bearer ${accessToken}` },
  });
  const accountsByCode: Record<string, string> = {};
  for (const account of accountsRes.json()) {
    accountsByCode[account.code] = account.id;
  }

  const periodRes = await app.inject({
    method: "POST",
    url: `/companies/${companyId}/fiscal-periods`,
    headers: { authorization: `Bearer ${accessToken}` },
    payload: { name: "FY2026", startDate: "2026-01-01", endDate: "2026-12-31" },
  });
  const fiscalPeriodId = periodRes.json().id;

  return { accessToken, userId: user.id, companyId, accountsByCode, fiscalPeriodId };
}

interface PostEntryLine {
  accountId: string;
  partnerId?: string;
  debit?: number;
  credit?: number;
  description?: string;
}

// Draft bir yevmiye kaydı oluşturup hemen POST eder (post edilmiş bir kaydı
// senaryonun ön koşulu olarak hazırlamak için testlerde kullanılır).
export async function postManualEntry(
  app: FastifyInstance,
  accessToken: string,
  companyId: string,
  input: { entryDate: string; description?: string; lines: PostEntryLine[] },
) {
  const createRes = await app.inject({
    method: "POST",
    url: `/companies/${companyId}/journal-entries`,
    headers: { authorization: `Bearer ${accessToken}` },
    payload: { entryDate: input.entryDate, description: input.description, lines: input.lines },
  });
  if (createRes.statusCode !== 201) {
    throw new Error(`Failed to create journal entry: ${createRes.body}`);
  }
  const entry = createRes.json();

  const postRes = await app.inject({
    method: "POST",
    url: `/companies/${companyId}/journal-entries/${entry.id}/post`,
    headers: { authorization: `Bearer ${accessToken}` },
  });
  if (postRes.statusCode !== 200) {
    throw new Error(`Failed to post journal entry: ${postRes.body}`);
  }
  return postRes.json();
}

export async function createWarehouse(app: FastifyInstance, accessToken: string, companyId: string) {
  const res = await app.inject({
    method: "POST",
    url: `/companies/${companyId}/warehouses`,
    headers: { authorization: `Bearer ${accessToken}` },
    payload: { code: "MAIN", name: "Main Warehouse" },
  });
  if (res.statusCode !== 201) throw new Error(`Failed to create warehouse: ${res.body}`);
  return res.json();
}

export async function createItem(
  app: FastifyInstance,
  accessToken: string,
  companyId: string,
  accountsByCode: Record<string, string>,
  overrides: { sku?: string; costingMethod?: "FIFO" | "WEIGHTED_AVERAGE" } = {},
) {
  const res = await app.inject({
    method: "POST",
    url: `/companies/${companyId}/items`,
    headers: { authorization: `Bearer ${accessToken}` },
    payload: {
      sku: overrides.sku ?? "WIDGET",
      name: "Widget",
      unit: "pcs",
      costingMethod: overrides.costingMethod ?? "WEIGHTED_AVERAGE",
      inventoryAccountId: accountsByCode["1200"],
      cogsAccountId: accountsByCode["5000"],
      revenueAccountId: accountsByCode["4000"],
    },
  });
  if (res.statusCode !== 201) throw new Error(`Failed to create item: ${res.body}`);
  return res.json();
}
