// Tek seferlik düzeltme: demo şirket İngilizce hesap isimleriyle seed
// edilmişti (seed-defaults artık locale alıyor); mevcut kayıtları Türkçe'ye
// çevirir. Yeni oluşturulan şirketler için gerekmez.
import { DEMO_EMAIL, DEMO_PASSWORD } from "./seed-demo.mjs";

const API = process.env.API_URL ?? "http://localhost:3000";

const TR_NAMES = {
  "1000": "Kasa ve Nakit Benzerleri",
  "1100": "Alıcılar (Ticari Alacaklar)",
  "1200": "Stoklar",
  "1500": "Maddi Duran Varlıklar",
  "2000": "Satıcılar (Ticari Borçlar)",
  "2100": "Ödenecek Vergi ve Fonlar",
  "3000": "Sermaye",
  "3900": "Geçmiş Yıl Kârları",
  "4000": "Satış Gelirleri",
  "5000": "Satılan Malın Maliyeti",
  "6000": "Faaliyet Giderleri",
};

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
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}: ${JSON.stringify(data)}`);
  return data;
}

const { accessToken } = await api("POST", "/auth/login", { email: DEMO_EMAIL, password: DEMO_PASSWORD });
const companies = await api("GET", "/companies", undefined, accessToken);
const company = companies[0];
const accounts = await api("GET", `/companies/${company.id}/accounts`, undefined, accessToken);

let updated = 0;
for (const account of accounts) {
  const trName = TR_NAMES[account.code];
  if (trName && account.name !== trName) {
    await api("PATCH", `/companies/${company.id}/accounts/${account.id}`, { name: trName }, accessToken);
    console.log(`✓ ${account.code}: "${account.name}" -> "${trName}"`);
    updated++;
  }
}
console.log(`\n${updated} hesap adı güncellendi.`);
