import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class PreferencesService {
  constructor(private readonly prisma: PrismaService) {}

  async getDefaultDocumentId(userId: string): Promise<string | null> {
    const p = await this.prisma.userPreference.findUnique({
      where: { userId },
      select: { defaultDocumentId: true },
    });
    return p?.defaultDocumentId ?? null;
  }

  async setDefaultDocumentId(
    userId: string,
    documentId: string | null,
  ): Promise<void> {
    await this.prisma.userPreference.upsert({
      where: { userId },
      create: { userId, defaultDocumentId: documentId },
      update: { defaultDocumentId: documentId },
    });
  }

  async getPreferencesWithName(userId: string): Promise<{
    defaultDocumentId: string | null;
    defaultFilename: string | null;
  }> {
    const p = await this.prisma.userPreference.findUnique({
      where: { userId },
      include: { defaultDocument: { select: { id: true, filename: true } } },
    });
    if (!p) {
      return { defaultDocumentId: null, defaultFilename: null };
    }
    return {
      defaultDocumentId: p.defaultDocument?.id ?? null,
      defaultFilename: p.defaultDocument?.filename ?? null,
    };
  }
}
