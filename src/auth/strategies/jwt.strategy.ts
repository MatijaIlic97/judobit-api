import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AuthService } from '../auth.service.js';
import { Role } from '../../generated/prisma/enums.js';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private authService: AuthService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey:
        process.env.JWT_SECRET ??
        (() => {
          throw new Error('Jwt Secret is not defined');
        })(),
    });
  }

  validate(payload: {
    sub: number;
    email: string;
    role: Role;
    tokenVersion: number;
  }) {
    return this.authService.validateJwtUser(payload);
  }
}
