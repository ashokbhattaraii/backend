import { Controller, Get } from '@nestjs/common';

import { BankService } from './bank.service';

@Controller('banks')
export class BankController {
  constructor(private readonly BankService: BankService) {}

  @Get('/')
  getAllBanks(): any {
    return this.BankService.fetchBanks();
  }
}
