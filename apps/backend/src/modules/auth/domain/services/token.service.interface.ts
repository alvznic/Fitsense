export const TOKEN_SERVICE = 'TOKEN_SERVICE';

export interface TokenServiceInterface {
  generateToken(payload: { sub: number; email: string; role?: string }): Promise<string>;
  verifyToken(token: string): Promise<any>;
}
