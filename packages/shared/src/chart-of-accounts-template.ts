export type AccountTypeName = "ASSET" | "LIABILITY" | "EQUITY" | "REVENUE" | "EXPENSE";
export type NormalBalanceName = "DEBIT" | "CREDIT";

export interface DefaultAccountTemplate {
  code: string;
  nameEn: string;
  nameTr: string;
  type: AccountTypeName;
  normalBalance: NormalBalanceName;
  parentCode?: string;
}

// Şirket kurulurken "basit kullanım" isteyen kullanıcılar için tek tıkla
// yüklenebilecek genel/uluslararası nitelikte hazır bir hesap planı.
// Gelişmiş kullanıcılar bunu hiç kullanmadan kendi hesap planlarını kurabilir.
// Hesap kodları/yapısı ülkeye özel değildir (tek düzen hesap planı değildir);
// sadece görünen isim, seed anındaki arayüz diline göre EN ya da TR seçilir —
// hesap oluşturulduktan sonra kullanıcı istediği gibi yeniden adlandırabilir.
export const DEFAULT_CHART_OF_ACCOUNTS: DefaultAccountTemplate[] = [
  { code: "1000", nameEn: "Cash and Cash Equivalents", nameTr: "Kasa ve Nakit Benzerleri", type: "ASSET", normalBalance: "DEBIT" },
  { code: "1100", nameEn: "Accounts Receivable", nameTr: "Alıcılar (Ticari Alacaklar)", type: "ASSET", normalBalance: "DEBIT" },
  { code: "1200", nameEn: "Inventory", nameTr: "Stoklar", type: "ASSET", normalBalance: "DEBIT" },
  { code: "1500", nameEn: "Fixed Assets", nameTr: "Maddi Duran Varlıklar", type: "ASSET", normalBalance: "DEBIT" },
  { code: "2000", nameEn: "Accounts Payable", nameTr: "Satıcılar (Ticari Borçlar)", type: "LIABILITY", normalBalance: "CREDIT" },
  { code: "2100", nameEn: "Taxes Payable", nameTr: "Ödenecek Vergi ve Fonlar", type: "LIABILITY", normalBalance: "CREDIT" },
  { code: "3000", nameEn: "Share Capital", nameTr: "Sermaye", type: "EQUITY", normalBalance: "CREDIT" },
  { code: "3900", nameEn: "Retained Earnings", nameTr: "Geçmiş Yıl Kârları", type: "EQUITY", normalBalance: "CREDIT" },
  { code: "4000", nameEn: "Sales Revenue", nameTr: "Satış Gelirleri", type: "REVENUE", normalBalance: "CREDIT" },
  { code: "5000", nameEn: "Cost of Goods Sold", nameTr: "Satılan Malın Maliyeti", type: "EXPENSE", normalBalance: "DEBIT" },
  { code: "6000", nameEn: "Operating Expenses", nameTr: "Faaliyet Giderleri", type: "EXPENSE", normalBalance: "DEBIT" },
];
