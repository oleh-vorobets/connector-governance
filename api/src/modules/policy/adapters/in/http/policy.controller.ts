import { Body, Controller, Get, Post, UseFilters } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import {
  type AuthenticatedAdministrator,
  CurrentAdministrator,
} from '../../../../auth/index.js';
import { GetHistory } from '../../../application/use-cases/get-history.js';
import { GetPolicy } from '../../../application/use-cases/get-policy.js';
import { ListConnectors } from '../../../application/use-cases/list-connectors.js';
import { PublishPolicy } from '../../../application/use-cases/publish-policy.js';
import { ConnectorResponseDto } from './connector-response.dto.js';
import { HistoryEntryResponseDto } from './history-entry-response.dto.js';
import { PolicyErrorFilter } from './policy-error.filter.js';
import { PolicyResponseDto } from './policy-response.dto.js';
import { PublishPolicyDto } from './publish-policy.dto.js';

@Controller()
@UseFilters(PolicyErrorFilter)
@ApiUnauthorizedResponse({ description: 'Not signed in' })
export class PolicyController {
  constructor(
    private readonly listConnectors: ListConnectors,
    private readonly getPolicy: GetPolicy,
    private readonly publishPolicy: PublishPolicy,
    private readonly getHistory: GetHistory,
  ) {}

  @Get('connectors')
  @ApiOkResponse({ type: [ConnectorResponseDto] })
  connectors(): Promise<ConnectorResponseDto[]> {
    return this.listConnectors.execute();
  }

  @Get('policy')
  @ApiOkResponse({ type: PolicyResponseDto })
  current(): Promise<PolicyResponseDto> {
    return this.getPolicy.execute();
  }

  @Post('policy')
  @ApiCreatedResponse({ type: PolicyResponseDto })
  @ApiBadRequestResponse({ description: 'The body has the wrong shape' })
  @ApiConflictResponse({ description: 'basedOnVersion is no longer current' })
  @ApiUnprocessableEntityResponse({
    description: 'Unknown connector, or nothing would change',
  })
  publish(
    @Body() body: PublishPolicyDto,
    @CurrentAdministrator() { id }: AuthenticatedAdministrator,
  ): Promise<PolicyResponseDto> {
    return this.publishPolicy.execute({ ...body, administratorId: id });
  }

  @Get('history')
  @ApiOkResponse({ type: [HistoryEntryResponseDto] })
  history(): Promise<HistoryEntryResponseDto[]> {
    return this.getHistory.execute();
  }
}
