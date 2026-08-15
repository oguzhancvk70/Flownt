// Kalıcı bir demo hesabı + gerçekçi kullanım verisi oluşturur (manuel test için).
// Çalışan API'ye karşı HTTP istekleriyle çalışır (ham SQL değil) — böylece
// bakiye/stok/fatura iş kurallarının tamamı gerçek servislerden geçer.
//
// Kullanım: node scripts/seed-demo.mjs
// Gerekli: API http://localhost:3000 üzerinde ayakta olmalı.
//
// İdempotent'tir: script tekrar çalıştırılırsa zaten var olan kurulum
// adımlarını atlar, sadece eksik olanları tamamlar.

const API = process.env.API_URL ?? "http://localhost:3000";

export const DEMO_EMAIL = "demo@muhasebe.dev";
export const DEMO_PASSWORD = "demo12345";
const COMPANY_NAME = "Demo Ticaret A.Ş.";

async function api(method, path, body, token) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : undefined;
  if (!res.ok) {
    throw new Error(`${method} ${path} -> ${res.status}: ${JSON.stringify(data)}`);
  }
  return data;
}

async function ensureUser() {
  try {
    const login = await api("POST", "/auth/login", { email: DEMO_EMAIL, password: DEMO_PASSWORD });
    console.log(`✓ Demo kullanıcı zaten var: ${DEMO_EMAIL}`);
    return login.accessToken;
  } catch {
    const reg = await api("POST", "/auth/register", {
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
      fullName: "Demo Kullanıcı",
    });
    console.log(`✓ Demo kullanıcı oluşturuldu: ${DEMO_EMAIL}`);
    return reg.accessToken;
  }
}

async function ensureCompany(token) {
  const companies = await api("GET", "/companies", undefined, token);
  const existing = companies.find((c) => c.name === COMPANY_NAME);
  if (existing) {
    console.log(`✓ Şirket zaten var: ${COMPANY_NAME}`);
    return existing;
  }
  const company = await api("POST", "/companies", { name: COMPANY_NAME, functionalCurrency: "TRY" }, token);
  console.log(`✓ Şirket oluşturuldu: ${COMPANY_NAME} (TRY)`);
  return company;
}

async function ensureAccounts(companyId, token) {
  const accounts = await api("GET", `/companies/${companyId}/accounts`, undefined, token);
  if (accounts.length > 0) {
    console.log(`✓ Hesap planı zaten yüklü (${accounts.length} hesap)`);
    return accounts;
  }
  const seeded = await api("POST", `/companies/${companyId}/accounts/seed-defaults`, {}, token);
  console.log(`✓ Hesap planı yüklendi (${seeded.length} hesap)`);
  return seeded;
}

async function ensureFiscalPeriod(companyId, token) {
  const periods = await api("GET", `/companies/${companyId}/fiscal-periods`, undefined, token);
  const existing = periods.find((p) => p.name === "FY2026");
  if (existing) {
    console.log("✓ Mali dönem zaten var: FY2026");
    return existing;
  }
  const period = await api(
    "POST",
    `/companies/${companyId}/fiscal-periods`,
    { name: "FY2026", startDate: "2026-01-01", endDate: "2026-12-31" },
    token,
  );
  console.log("✓ Mali dönem oluşturuldu: FY2026");
  return period;
}

async function ensureWarehouse(companyId, token) {
  const warehouses = await api("GET", `/companies/${companyId}/warehouses`, undefined, token);
  const existing = warehouses.find((w) => w.code === "MERKEZ");
  if (existing) return existing;
  const warehouse = await api("POST", `/companies/${companyId}/warehouses`, { code: "MERKEZ", name: "Merkez Depo" }, token);
  console.log("✓ Depo oluşturuldu: Merkez Depo");
  return warehouse;
}

async function ensureItems(companyId, token, byCode) {
  const existing = await api("GET", `/companies/${companyId}/items`, undefined, token);
  if (existing.length > 0) {
    console.log(`✓ Stok kalemleri zaten var (${existing.length} kalem)`);
    return existing;
  }
  const defs = [
    { sku: "LP-100", name: "Laptop", unit: "adet", costingMethod: "FIFO" },
    { sku: "KB-200", name: "Kablosuz Klavye", unit: "adet", costingMethod: "WEIGHTED_AVERAGE" },
    { sku: "MN-300", name: "27\" Monitör", unit: "adet", costingMethod: "WEIGHTED_AVERAGE" },
    { sku: "MS-400", name: "Kablosuz Mouse", unit: "adet", costingMethod: "WEIGHTED_AVERAGE" },
  ];
  const created = [];
  for (const def of defs) {
    const item = await api(
      "POST",
      `/companies/${companyId}/items`,
      {
        ...def,
        inventoryAccountId: byCode["1200"],
        cogsAccountId: byCode["5000"],
        revenueAccountId: byCode["4000"],
      },
      token,
    );
    created.push(item);
  }
  console.log(`✓ ${created.length} stok kalemi oluşturuldu`);
  return created;
}

async function ensurePartners(companyId, token, byCode) {
  const existing = await api("GET", `/companies/${companyId}/partners`, undefined, token);
  if (existing.length > 0) {
    console.log(`✓ Cari hesaplar zaten var (${existing.length} cari)`);
    return existing;
  }
  const defs = [
    { type: "CUSTOMER", name: "ABC Yazılım Ltd. Şti.", email: "info@abcyazilim.test", controlAccountId: byCode["1100"] },
    { type: "CUSTOMER", name: "Mehmet Demir", email: "mehmet.demir@test.com", controlAccountId: byCode["1100"] },
    { type: "VENDOR", name: "Teknoloji Tedarik A.Ş.", email: "satis@teknotedarik.test", controlAccountId: byCode["2000"] },
    { type: "VENDOR", name: "İthalat Dış Ticaret Ltd.", email: "info@ithalatdis.test", controlAccountId: byCode["2000"] },
  ];
  const created = [];
  for (const def of defs) {
    created.push(await api("POST", `/companies/${companyId}/partners`, def, token));
  }
  console.log(`✓ ${created.length} cari hesap oluşturuldu`);
  return created;
}

async function ensureCashBankAccounts(companyId, token) {
  const existing = await api("GET", `/companies/${companyId}/cash-bank-accounts`, undefined, token);
  if (existing.length > 0) {
    console.log(`✓ Kasa/banka hesapları zaten var (${existing.length})`);
    return existing;
  }
  const cash = await api(
    "POST",
    `/companies/${companyId}/cash-bank-accounts`,
    { type: "CASH", name: "Ana Kasa", accountCode: "1001", accountName: "Ana Kasa" },
    token,
  );
  const bank = await api(
    "POST",
    `/companies/${companyId}/cash-bank-accounts`,
    { type: "BANK", name: "İş Bankası TL Hesabı", bankName: "Türkiye İş Bankası", accountCode: "1010", accountName: "İş Bankası TL Hesabı" },
    token,
  );
  console.log("✓ Kasa ve banka hesabı oluşturuldu");
  return [cash, bank];
}

async function ensureTaxRate(companyId, token, byCode) {
  const existing = await api("GET", `/companies/${companyId}/tax-rates`, undefined, token);
  if (existing.length > 0) return existing[0];
  const taxRate = await api(
    "POST",
    `/companies/${companyId}/tax-rates`,
    { name: "KDV %20", rate: 0.2, taxAccountId: byCode["2100"] },
    token,
  );
  console.log("✓ Vergi oranı oluşturuldu: KDV %20");
  return taxRate;
}

async function postInvoice(companyId, token, payload) {
  const invoice = await api("POST", `/companies/${companyId}/invoices`, payload, token);
  await api("POST", `/companies/${companyId}/invoices/${invoice.id}/post`, {}, token);
  return invoice;
}

async function main() {
  console.log(`API: ${API}\n`);

  const token = await ensureUser();
  const company = await ensureCompany(token);
  const accounts = await ensureAccounts(company.id, token);
  const byCode = Object.fromEntries(accounts.map((a) => [a.code, a.id]));
  await ensureFiscalPeriod(company.id, token);
  const warehouse = await ensureWarehouse(company.id, token);
  const items = await ensureItems(company.id, token, byCode);
  const partners = await ensurePartners(company.id, token, byCode);
  const [cash, bank] = await ensureCashBankAccounts(company.id, token);
  const taxRate = await ensureTaxRate(company.id, token, byCode);

  const existingInvoices = await api("GET", `/companies/${company.id}/invoices`, undefined, token);
  if (existingInvoices.length > 0) {
    console.log(`\n✓ Zaten ${existingInvoices.length} fatura var — işlem verisi tekrar oluşturulmadı.`);
    console.log("\nDemo giriş bilgileri:");
    console.log(`  E-posta : ${DEMO_EMAIL}`);
    console.log(`  Şifre   : ${DEMO_PASSWORD}`);
    return;
  }

  const [laptop, keyboard, monitor, mouse] = items;
  const [customer1, customer2, vendor1, vendor2] = partners;

  console.log("\n— İşlem verisi oluşturuluyor —");

  // Satıcılardan stok alımı (fatura postalanınca stok girişi + muhasebe otomatik işler)
  const purchase1 = await postInvoice(company.id, token, {
    type: "PURCHASE",
    partnerId: vendor1.id,
    issueDate: "2026-01-10",
    warehouseId: warehouse.id,
    lines: [
      { itemId: laptop.id, description: "Laptop alımı", quantity: 10, unitPrice: 18000, taxRateId: taxRate.id },
      { itemId: mouse.id, description: "Mouse alımı", quantity: 30, unitPrice: 150, taxRateId: taxRate.id },
    ],
  });
  console.log(`✓ Alış faturası postalandı: ${purchase1.number}`);

  const purchase2 = await postInvoice(company.id, token, {
    type: "PURCHASE",
    partnerId: vendor2.id,
    issueDate: "2026-01-15",
    warehouseId: warehouse.id,
    lines: [
      { itemId: monitor.id, description: "Monitör alımı", quantity: 15, unitPrice: 4500, taxRateId: taxRate.id },
      { itemId: keyboard.id, description: "Klavye alımı", quantity: 20, unitPrice: 350, taxRateId: taxRate.id },
    ],
  });
  console.log(`✓ Alış faturası postalandı: ${purchase2.number}`);

  // Müşterilere satış
  const sale1 = await postInvoice(company.id, token, {
    type: "SALES",
    partnerId: customer1.id,
    issueDate: "2026-02-01",
    warehouseId: warehouse.id,
    lines: [
      { itemId: laptop.id, description: "Laptop satışı", quantity: 3, unitPrice: 24000, taxRateId: taxRate.id },
      { itemId: mouse.id, description: "Mouse satışı", quantity: 5, unitPrice: 250, taxRateId: taxRate.id },
    ],
  });
  console.log(`✓ Satış faturası postalandı: ${sale1.number}`);

  const sale2 = await postInvoice(company.id, token, {
    type: "SALES",
    partnerId: customer2.id,
    issueDate: "2026-02-05",
    warehouseId: warehouse.id,
    lines: [{ itemId: monitor.id, description: "Monitör satışı", quantity: 2, unitPrice: 6000, taxRateId: taxRate.id }],
  });
  console.log(`✓ Satış faturası postalandı: ${sale2.number}`);

  // Taslak halinde bırakılan bir satış faturası (post/iptal akışını elle test etmek için)
  await api(
    "POST",
    `/companies/${company.id}/invoices`,
    {
      type: "SALES",
      partnerId: customer1.id,
      issueDate: "2026-02-20",
      warehouseId: warehouse.id,
      lines: [{ itemId: keyboard.id, description: "Klavye satışı (taslak)", quantity: 4, unitPrice: 500, taxRateId: taxRate.id }],
    },
    token,
  );
  console.log("✓ Taslak satış faturası oluşturuldu (postalanmadı)");

  // Müşteriden kısmi tahsilat
  const sale1Total = Number(sale1.total ?? 0) || (3 * 24000 + 5 * 250) * 1.2;
  const payment1 = await api(
    "POST",
    `/companies/${company.id}/payments`,
    {
      direction: "RECEIPT",
      partnerId: customer1.id,
      cashBankAccountId: bank.id,
      amount: Math.round(sale1Total * 0.6),
      paymentDate: "2026-02-10",
      reference: "Kısmi tahsilat",
      allocations: [{ invoiceId: sale1.id, amount: Math.round(sale1Total * 0.6) }],
    },
    token,
  );
  await api("POST", `/companies/${company.id}/payments/${payment1.id}/post`, {}, token);
  console.log("✓ Tahsilat postalandı (ABC Yazılım'dan kısmi ödeme)");

  // Vergi tedarikçisine tam ödeme
  const purchase2Total = Number(purchase2.total ?? 0) || (15 * 4500 + 20 * 350) * 1.2;
  const payment2 = await api(
    "POST",
    `/companies/${company.id}/payments`,
    {
      direction: "DISBURSEMENT",
      partnerId: vendor2.id,
      cashBankAccountId: bank.id,
      amount: purchase2Total,
      paymentDate: "2026-02-12",
      reference: "Fatura ödemesi",
      allocations: [{ invoiceId: purchase2.id, amount: purchase2Total }],
    },
    token,
  );
  await api("POST", `/companies/${company.id}/payments/${payment2.id}/post`, {}, token);
  console.log("✓ Ödeme postalandı (İthalat Dış Ticaret'e tam ödeme)");

  // Postalanmamış bir taslak tahsilat (elle post/iptal denemesi için)
  await api(
    "POST",
    `/companies/${company.id}/payments`,
    {
      direction: "RECEIPT",
      partnerId: customer2.id,
      cashBankAccountId: cash.id,
      amount: 1000,
      paymentDate: "2026-02-25",
      reference: "Taslak tahsilat",
      allocations: [],
    },
    token,
  );
  console.log("✓ Taslak tahsilat oluşturuldu (postalanmadı)");

  // Basit bir gider kaydı (kira gideri)
  const rentEntry = await api(
    "POST",
    `/companies/${company.id}/journal-entries`,
    {
      entryDate: "2026-02-01",
      description: "Ofis kira gideri",
      lines: [
        { accountId: byCode["6000"], debit: 15000 },
        { accountId: cash.accountId, credit: 15000 },
      ],
    },
    token,
  );
  await api("POST", `/companies/${company.id}/journal-entries/${rentEntry.id}/post`, {}, token);
  console.log("✓ Kira gideri yevmiye kaydı postalandı");

  console.log(`\n✅ Demo veri hazır — Şirket: ${COMPANY_NAME}`);
  console.log("\nDemo giriş bilgileri:");
  console.log(`  E-posta : ${DEMO_EMAIL}`);
  console.log(`  Şifre   : ${DEMO_PASSWORD}`);
}

// Sadece doğrudan çalıştırılınca seed et — başka bir script DEMO_EMAIL/
// DEMO_PASSWORD sabitlerini import ettiğinde tekrar tetiklenmesin.
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error("\n❌ Seed işlemi başarısız:", err.message);
    process.exit(1);
  });
}
