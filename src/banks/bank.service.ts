import { Injectable } from '@nestjs/common';
import { Banks } from './bank.types';
import { banks } from './bank.list';

@Injectable()
export class BankService {
  constructor() {}

  fetchBanks(): Banks[] {
    return banks;
  }
}
