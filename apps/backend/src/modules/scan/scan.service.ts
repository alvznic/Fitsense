import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateScanDto } from './dto/create-scan.dto';

@Injectable()
export class ScanService {
  constructor(private readonly prisma: PrismaService) {}

  async saveScan(userId: number, dto: CreateScanDto) {
    const customer = await this.prisma.customers.findFirst({
      where: { userid: userId },
    });

    if (!customer) {
      throw new NotFoundException('Customer account not found for current user');
    }

    const scan = await this.prisma.bodyScan.create({
      data: {
        customerId: customer.id,
        scanId: dto.scanId || `scan_${Date.now()}`,
        postureScore: Math.round(dto.postureScore),
        postureData: dto.postureData,
        muscleMetrics: dto.muscleMetrics,
        prescriptions: dto.prescriptions || [],
        scannedAt: dto.scannedAt ? new Date(dto.scannedAt) : new Date(),
      },
    });

    // Keep customer baseline metrics calibrated with canonical phenotype label
    const rawSomatotype = typeof dto.muscleMetrics?.somatotype === 'string' ? dto.muscleMetrics.somatotype.trim() : '';
    const rawLower = rawSomatotype.toLowerCase();
    const somatotype = rawLower.includes('ecto')
      ? 'Ectomorph'
      : rawLower.includes('endo')
      ? 'Endomorph'
      : rawLower.includes('meso')
      ? 'Mesomorph'
      : rawSomatotype || undefined;
    const shoulderStatus = dto.postureData?.shoulder_status || 'Balanced';
    const pelvisStatus = dto.postureData?.pelvis_status || 'Balanced';
    const summary = `Posture Score: ${Math.round(dto.postureScore)}/100, Shoulder: ${shoulderStatus}, Pelvis: ${pelvisStatus}`;

    await this.prisma.customers.update({
      where: { id: customer.id },
      data: {
        ...(somatotype ? { somatotype } : {}),
        postureAssessment: summary,
      },
    }).catch(() => {});

    return scan;
  }

  async getHistory(userId: number) {
    const customer = await this.prisma.customers.findFirst({
      where: { userid: userId },
    });

    if (!customer) return [];

    return this.prisma.bodyScan.findMany({
      where: { customerId: customer.id },
      orderBy: { scannedAt: 'desc' },
      take: 50,
    });
  }

  async getLatest(userId: number) {
    const customer = await this.prisma.customers.findFirst({
      where: { userid: userId },
    });

    if (!customer) return null;

    return this.prisma.bodyScan.findFirst({
      where: { customerId: customer.id },
      orderBy: { scannedAt: 'desc' },
    });
  }

  async deleteScan(userId: number, scanId: number | string) {
    const customer = await this.prisma.customers.findFirst({
      where: { userid: userId },
    });

    if (!customer) {
      throw new NotFoundException('Customer not found');
    }

    const numericId = typeof scanId === 'string' ? parseInt(scanId, 10) : scanId;

    if (!isNaN(numericId)) {
      await this.prisma.bodyScan.deleteMany({
        where: { id: numericId, customerId: customer.id },
      });
    } else {
      await this.prisma.bodyScan.deleteMany({
        where: { scanId: String(scanId), customerId: customer.id },
      });
    }

    return { success: true };
  }
}

