import { Controller, Post, Get, Delete, Body, Param, UseGuards, Req } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ScanService } from './scan.service';
import { CreateScanDto } from './dto/create-scan.dto';

@Controller('scans')
@UseGuards(AuthGuard('jwt'))
export class ScanController {
  constructor(private readonly scanService: ScanService) {}

  @Post()
  async saveScan(@Req() req: any, @Body() dto: CreateScanDto) {
    const scan = await this.scanService.saveScan(req.user.userId, dto);
    return { success: true, data: scan };
  }

  @Get()
  async getHistory(@Req() req: any) {
    const history = await this.scanService.getHistory(req.user.userId);
    return { success: true, data: history };
  }

  @Get('latest')
  async getLatest(@Req() req: any) {
    const latest = await this.scanService.getLatest(req.user.userId);
    return { success: true, data: latest };
  }

  @Delete(':id')
  async deleteScan(@Req() req: any, @Param('id') id: string) {
    return this.scanService.deleteScan(req.user.userId, id);
  }
}

