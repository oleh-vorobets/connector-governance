import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { GetAdministrator } from '../../../application/use-cases/get-administrator.js';
import { RefreshSession } from '../../../application/use-cases/refresh-session.js';
import { SignIn } from '../../../application/use-cases/sign-in.js';
import { SignOut } from '../../../application/use-cases/sign-out.js';
import { AdministratorResponseDto } from './administrator-response.dto.js';
import { AuthErrorFilter } from './auth-error.filter.js';
import {
  type AuthenticatedAdministrator,
  CurrentAdministrator,
} from './current-administrator.decorator.js';
import { LoginLimitGuard } from './login-limit.guard.js';
import { LoginDto } from './login.dto.js';
import { Public } from './public.decorator.js';
import { RefreshTokenDto } from './refresh-token.dto.js';
import { TokenPairResponseDto } from './token-pair-response.dto.js';

@Controller('auth')
@UseFilters(AuthErrorFilter)
export class AuthController {
  constructor(
    private readonly signIn: SignIn,
    private readonly refreshSession: RefreshSession,
    private readonly signOut: SignOut,
    private readonly getAdministrator: GetAdministrator,
  ) {}

  @Public()
  @UseGuards(LoginLimitGuard)
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: TokenPairResponseDto })
  @ApiBadRequestResponse({ description: 'The body has the wrong shape' })
  @ApiUnauthorizedResponse({ description: 'Wrong email or password' })
  @ApiTooManyRequestsResponse({ description: 'Too many attempts' })
  login(@Body() body: LoginDto): Promise<TokenPairResponseDto> {
    return this.signIn.execute(body);
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: TokenPairResponseDto })
  @ApiBadRequestResponse({ description: 'The body has the wrong shape' })
  @ApiUnauthorizedResponse({ description: 'The session is over' })
  refresh(
    @Body() { refreshToken }: RefreshTokenDto,
  ): Promise<TokenPairResponseDto> {
    return this.refreshSession.execute(refreshToken);
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Signed out, or nothing to sign out' })
  @ApiBadRequestResponse({ description: 'The body has the wrong shape' })
  async logout(@Body() { refreshToken }: RefreshTokenDto): Promise<void> {
    await this.signOut.execute(refreshToken);
  }

  @Get('me')
  @ApiOkResponse({ type: AdministratorResponseDto })
  @ApiUnauthorizedResponse({ description: 'Not signed in' })
  async me(
    @CurrentAdministrator() { id }: AuthenticatedAdministrator,
  ): Promise<AdministratorResponseDto> {
    const { email } = await this.getAdministrator.execute(id);
    return { email };
  }
}
