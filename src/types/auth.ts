export type LoginAccessMode = 'guest' | 'full';

export interface GoogleUser {
  id: string;
  email: string;
  name: string;
  picture: string;
  domain?: string;
  signedInAt: string;
  accessMode: LoginAccessMode;
  hasVerificationAccess?: boolean;
  role?: string;
}

export interface AuthState {
  user: GoogleUser | null;
  isLoading: boolean;
}
