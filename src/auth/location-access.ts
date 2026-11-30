// auth/location-access.ts
import { ForbiddenException } from '@nestjs/common';
import { Location, Role } from '../generated/prisma/enums.js';

/** request.user as attached by the JWT guard, with the user's home location. */
export type LocationScopedUser = { id: number; role: Role; location: Location };

/** Admins see every location; everyone else only their own. */
export function locationFilter(user: LocationScopedUser) {
  return user.role === Role.ADMIN ? undefined : { location: user.location };
}

// ✅ Admins access every location; everyone else only their own.
export function assertLocationAccess(
  location: string,
  user: LocationScopedUser,
) {
  if (user.role === Role.ADMIN) return;
  if (user.location !== location) {
    throw new ForbiddenException(
      'You can only access the cash register for your own location',
    );
  }
}
