export const COMPANY_ROLES = ["OWNER", "ADMIN", "ACCOUNTANT", "VIEWER"] as const;

export type CompanyRoleName = (typeof COMPANY_ROLES)[number];

// Yüksek sayı = daha fazla yetki. requireCompanyRole gibi middleware'ler
// bir kullanıcının rolünün minimum gereksinimi karşılayıp karşılamadığını
// bu sıralamayla kontrol eder.
export const ROLE_RANK: Record<CompanyRoleName, number> = {
  OWNER: 4,
  ADMIN: 3,
  ACCOUNTANT: 2,
  VIEWER: 1,
};

export function roleAtLeast(role: CompanyRoleName, minRole: CompanyRoleName): boolean {
  return ROLE_RANK[role] >= ROLE_RANK[minRole];
}
