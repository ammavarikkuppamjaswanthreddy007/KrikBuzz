export type UserRole = 'FAN' | 'ADMIN';

export interface PublicUser {
  id: string;
  name: string;
  handle: string;
  email: string;
  role: UserRole;
  favoriteTeamCode: string;
  points: number;
  accuracy: number;
  streak: number;
  predictionsWon: number;
  predictionsTotal: number;
  badge: string | null;
  createdAt: string;
}

export interface AuthTokenPayload {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
}
