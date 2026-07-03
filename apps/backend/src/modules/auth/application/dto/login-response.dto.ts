export class LoginResponseDto {
  access_token!: string;
  refresh_token?: string;
  user!: {
    id: number;
    email: string;
    hasCompletedOnboarding: boolean;
    firstName: string | null;
  };
}
