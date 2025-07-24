import { Controller, Post, Body, ValidationPipe } from '@nestjs/common';
import { HBLAutomationService } from './automations/hbl-automation.service';
import { CitizenBankAutomationService } from './automations/czbil-automation.service';
import {
  AccountsResult,
  TransactionsResult,
} from './interfaces/bank-automation.interface';
import { LoginRequestDto } from './dto/login-request.dto';
import { TransactionRequestDto } from './dto/transaction-request.dto';

@Controller('automations')
export class BankAutomationController {
  constructor(
    private readonly hblAutomationService: HBLAutomationService,
    private readonly CtznBankAutomationService: CitizenBankAutomationService,
  ) {}

  @Post('/hbl/accounts')
  async getHBLAccounts(
    @Body(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
    request?: LoginRequestDto,
  ): Promise<AccountsResult> {
    return await this.hblAutomationService.getAccounts(request);
  }

  @Post('/hbl/transactions')
  async getHBLTransactions(
    @Body(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
    request: TransactionRequestDto,
  ): Promise<TransactionsResult> {
    return await this.hblAutomationService.getTransactions(request);
  }

  @Post('/czbil/accounts')
  async getCitizenBankAccounts(
    @Body(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
    request?: LoginRequestDto,
  ): Promise<AccountsResult> {
    return await this.CtznBankAutomationService.getAccounts(request);
  }

  @Post('/czbil/transactions')
  async getCitizenBankTransactions(
    @Body(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
    request: TransactionRequestDto,
  ): Promise<TransactionsResult> {
    return await this.CtznBankAutomationService.getTransactions(request);
  }
}
