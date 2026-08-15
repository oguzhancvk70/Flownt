import type { PrismaClient } from "@muhasebe/db";
import { env } from "../../env";
import { ConflictError, NotFoundError, UnauthorizedError } from "../../lib/errors";
import { hashPassword, verifyPassword } from "../../lib/password";
import { generateRefreshToken, hashRefreshToken, signAccessToken } from "../../lib/tokens";

export class AuthService {
  constructor(private prisma: PrismaClient) {}

  async register(input: { email: string; password: string; fullName: string }) {
    const existing = await this.prisma.user.findUnique({ where: { email: input.email } });
    if (existing) throw new ConflictError("Email already registered");

    const passwordHash = await hashPassword(input.password);
    const user = await this.prisma.user.create({
      data: { email: input.email, passwordHash, fullName: input.fullName },
    });

    return this.issueTokens(user.id, user.email);
  }

  async login(input: { email: string; password: string }) {
    const user = await this.prisma.user.findUnique({ where: { email: input.email } });
    if (!user) throw new UnauthorizedError("Invalid credentials");

    const valid = await verifyPassword(input.password, user.passwordHash);
    if (!valid) throw new UnauthorizedError("Invalid credentials");

    return this.issueTokens(user.id, user.email);
  }

  async refresh(refreshToken: string) {
    const tokenHash = hashRefreshToken(refreshToken);
    const stored = await this.prisma.refreshToken.findUnique({ where: { tokenHash } });

    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
      throw new UnauthorizedError("Invalid refresh token");
    }

    // Rotation: eski token iptal edilir, yenisi verilir — çalınmış bir
    // refresh token tekrar kullanılmaya çalışılırsa geçersiz olur.
    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: stored.userId } });
    return this.issueTokens(user.id, user.email);
  }

  async logout(refreshToken: string) {
    const tokenHash = hashRefreshToken(refreshToken);
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, fullName: true, createdAt: true },
    });
    if (!user) throw new NotFoundError("User not found");
    return user;
  }

  async updateProfile(userId: string, input: { fullName: string }) {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { fullName: input.fullName },
      select: { id: true, email: true, fullName: true, createdAt: true },
    });
    return user;
  }

  private async issueTokens(userId: string, email: string) {
    const accessToken = await signAccessToken({ sub: userId, email });
    const { token: refreshToken, hash } = generateRefreshToken();
    const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);

    await this.prisma.refreshToken.create({ data: { userId, tokenHash: hash, expiresAt } });

    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { id: true, email: true, fullName: true, createdAt: true },
    });

    return { accessToken, refreshToken, user };
  }
}
