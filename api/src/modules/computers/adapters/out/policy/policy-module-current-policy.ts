import { Injectable } from '@nestjs/common';
import { GetPolicyFiles } from '../../../../policy/index.js';
import {
  CurrentPolicy,
  type DeliverablePolicy,
} from '../../../application/ports/current-policy.js';

@Injectable()
export class PolicyModuleCurrentPolicy extends CurrentPolicy {
  constructor(private readonly getPolicyFiles: GetPolicyFiles) {
    super();
  }

  get(): Promise<DeliverablePolicy> {
    return this.getPolicyFiles.execute();
  }
}
