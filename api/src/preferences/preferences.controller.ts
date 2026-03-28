import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { PreferencesService } from './preferences.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { JwtPayload } from '../auth/auth.service';

class PreferencesDto {
  defaultDocumentId!: string | null;
}

@Controller('preferences')
@UseGuards(JwtAuthGuard)
export class PreferencesController {
  constructor(private readonly preferences: PreferencesService) {}

  @Get()
  async get(@CurrentUser() user: JwtPayload) {
    return this.preferences.getPreferencesWithName(user.sub);
  }

  @Put()
  async put(
    @CurrentUser() user: JwtPayload,
    @Body() body: PreferencesDto,
  ) {
    await this.preferences.setDefaultDocumentId(
      user.sub,
      body.defaultDocumentId ?? null,
    );
    return { ok: true };
  }
}
