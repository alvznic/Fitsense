import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { TokenServiceInterface } from '../../domain/services/token.service.interface';

@Injectable()
export class JwtTokenService implements TokenServiceInterface {
  constructor(private readonly jwtService: JwtService) {}

  async generateToken(payload: { sub: number; email: string; role?: string }): Promise<string> {
    return this.jwtService.signAsync(payload);
  }

  async verifyToken(token: string): Promise<any> {
    return this.jwtService.verifyAsync(token);
  }
}
