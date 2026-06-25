import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './presentation/controllers/auth.controller';
import { authProviders } from './auth.providers';
import { JwtStrategy } from './infrastructure/strategies/jwt.strategy';
import { TOKEN_SERVICE } from './domain/services/token.service.interface';

@Module({
  imports: [
    PassportModule,
    JwtModule.register({
      secret: process.env.JWT_SECRET || 'super-secret-fitsense-jwt-key-change-me',
      signOptions: { expiresIn: '60d' },
    }),
  ],
  controllers: [AuthController],
  providers: [...authProviders, JwtStrategy],
  exports: [TOKEN_SERVICE],
})
export class AuthModule {}
