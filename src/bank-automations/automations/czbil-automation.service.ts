import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Builder, By, until, WebDriver } from 'selenium-webdriver';
import * as chrome from 'selenium-webdriver/chrome';
import {
  BankAccount,
  TransactionResponse,
  AccountsResult,
  TransactionsResult,
} from '../interfaces/bank-automation.interface';
import { TransactionPayloadDto } from '../dto/transaction-payload';
import { LoginRequestDto } from '../dto/login-request.dto';
import { TransactionRequestDto } from '../dto/transaction-request.dto';

import { TransactionFakerService } from 'src/fake-data/transaction-faker.service';

@Injectable()
export class CitizenBankAutomationService {
  private readonly logger = new Logger(CitizenBankAutomationService.name);
  private readonly isDevelopment = process.env.NODE_ENV === 'development';
  private driver: WebDriver;

  constructor(
    private configService: ConfigService,
    private readonly transactionFakerService: TransactionFakerService,
  ) {}

  private async initializeWebDriver(): Promise<WebDriver> {
    this.logger.log('Initializing WebDriver');

    const options = new chrome.Options();
    options.addArguments('--headless');
    options.addArguments('--window-size=1920,1080');
    options.addArguments('--disable-notifications');
    options.addArguments('--no-sandbox');
    options.addArguments('--disable-dev-shm-usage');

    this.driver = await new Builder()
      .forBrowser('chrome')
      .setChromeOptions(options)
      .build();

    this.logger.log('WebDriver initialized successfully');
    return this.driver;
  }

  private async performLogin(
    username?: string,
    password?: string,
  ): Promise<string> {
    const loginUrl = this.configService.get<string>('CITIZEN_URL');
    const finalUsername =
      username || this.configService.get<string>('CITIZEN_USERNAME');
    const finalPassword =
      password || this.configService.get<string>('CITIZEN_PASSWORD');

    if (!loginUrl || !finalUsername || !finalPassword) {
      throw new Error(
        'Missing required credentials (either provided or in environment variables)',
      );
    }

    this.logger.log(`Navigating to ${loginUrl}`);
    await this.driver.get(loginUrl);

    // Wait for page to fully load (including any JavaScript)
    await this.driver.sleep(5000);

    // Find login form elements
    this.logger.log('Locating login form elements');

    // Note: Update these selectors based on actual page inspection
    const usernameSelector = 'input[name="username"]';
    const passwordSelector = 'input[name="password"]';
    const submitSelector = 'button[type="submit"]';

    // Wait for the login form to load and find elements
    const usernameField = await this.driver.wait(
      until.elementLocated(By.css(usernameSelector)),
      10000,
    );
    const passwordField = await this.driver.findElement(
      By.css(passwordSelector),
    );
    const submitButton = await this.driver.findElement(By.css(submitSelector));

    // Enter credentials
    this.logger.log(`Entering username: ${finalUsername}`);
    await usernameField.sendKeys(finalUsername);

    this.logger.log('Entering password');
    await passwordField.sendKeys(finalPassword);

    // Submit the form
    this.logger.log('Submitting login form');
    await submitButton.click();

    // Wait for successful login
    this.logger.log('Waiting for login to complete');
    await this.driver.sleep(5000);

    // Check if login was successful
    try {
      // Check for elements that would indicate successful login
      // Replace with actual dashboard element selector
      await this.driver.wait(
        until.elementLocated(By.css('.card-header')),
        5000,
      );
      this.logger.log('Login successful');
    } catch {
      this.logger.warn(
        'Could not confirm successful login, attempting to continue anyway',
      );
    }

    // Extract the token using JavaScript
    this.logger.log('Extracting token from session...');
    const token: string = await this.driver.executeScript(
      `return sessionStorage.getItem("ngStorage-token")`,
    );

    if (!token) {
      throw new Error('Failed to extract authentication token');
    }

    this.logger.log('Token extracted successfully');
    return token.replace(/"/g, '');
  }

  private async fetchAccounts(token: string): Promise<BankAccount[]> {
    this.logger.log('Fetching account information...');

    const response = await fetch(
      'https://www.ctznbank.com.np/ibanking/expressBanking-corporate-web/api/accounts/operableAccount',
      {
        method: 'GET',
        headers: {
          Authorization: token,
          'Content-Type': 'application/json',
        },
        credentials: 'include',
      },
    );

    if (!response.ok) {
      throw new Error(`Failed to fetch accounts: ${response.statusText}`);
    }

    const accounts = (await response.json()) as BankAccount[];
    this.logger.log('Account information extraction successful');

    return accounts;
  }

  private async fetchTransactions(
    token: string,
    payload: TransactionPayloadDto,
  ): Promise<TransactionResponse[]> {
    const userAgent: string = await this.driver.executeScript(
      'return navigator.userAgent',
    );

    const response = await fetch(
      'https://www.ctznbank.com.np/ibanking/expressBanking-corporate-web/api/accounts/AcStatement',
      {
        method: 'POST',
        headers: {
          Authorization: token,
          'Content-Type': 'application/json',
          'User-Agent': userAgent,
          Referer: 'https://www.ctznbank.com.np/',
          Origin: 'https://www.ctznbank.com.np',
        },
        body: JSON.stringify(payload),
        credentials: 'include',
      },
    );
    if (!response.ok) {
      throw new Error(`Failed to fetch transactions: ${response.statusText}`);
    }
    return (await response.json()) as TransactionResponse[];
  }

  async getAccounts(request?: LoginRequestDto): Promise<AccountsResult> {
    try {
      // Initialize WebDriver
      await this.initializeWebDriver();

      // Perform login and get token
      const token = await this.performLogin(
        request?.username,
        request?.password,
      );

      // Fetch accounts
      const accounts = await this.fetchAccounts(token);

      return {
        success: true,
        accounts,
      };
    } catch (error) {
      this.logger.error('Get accounts error:', error);
      return {
        success: false,
        error:
          error instanceof Error ? error.message : 'Unknown error occurred',
      };
    } finally {
      if (this.driver) {
        this.logger.log('Closing WebDriver');
        await this.driver.quit();
      }
    }
  }

  private getDateRange(
    fromDate?: string,
    toDate?: string,
  ): { fromDate: string; toDate: string } {
    if (fromDate && toDate) {
      return { fromDate, toDate };
    }

    const today = new Date();
    const lastMonth = new Date(today);
    const calculatedToDate = today.toISOString().split('T')[0];

    // Subtract 1 month
    lastMonth.setMonth(lastMonth.getMonth() - 1);
    lastMonth.setDate(lastMonth.getDate() + 1);
    const calculatedFromDate = lastMonth.toISOString().split('T')[0];

    return {
      fromDate: fromDate || calculatedFromDate,
      toDate: toDate || calculatedToDate,
    };
  }

  async getTransactions(
    request: TransactionRequestDto,
  ): Promise<TransactionsResult> {
    try {
      // Initialize WebDriver
      await this.initializeWebDriver();

      // Perform login and get token
      const token = await this.performLogin(request.username, request.password);

      // Fetch accounts first to validate account number
      const accounts = await this.fetchAccounts(token);

      const { fromDate, toDate } = this.getDateRange(
        request.fromDate,
        request.toDate,
      );
      const transactionType = 'ALL';

      // Process transactions for all accounts or specific account
      const targetAccounts = request.accountNumber
        ? accounts.filter((acc) => acc.accountNumber === request.accountNumber)
        : accounts;

      if (targetAccounts.length === 0) {
        throw new Error(`Account number ${request.accountNumber} not found`);
      }

      this.logger.log(
        `Fetching transactions for ${targetAccounts.length} account(s)`,
      );

      // Fetch transactions for each target account
      let allTransactions: TransactionResponse[] = [];

      for (const account of targetAccounts) {
        const transactionPayload: TransactionPayloadDto = {
          accountNumber: account.accountNumber,
          accountingEntry: transactionType,
          fromDate,
          toDate,
        };

        this.logger.log(`Processing account: ${account.accountNumber}`);
        const transactions = await this.fetchTransactions(
          token,
          transactionPayload,
        );
        allTransactions.push(...transactions);
      }

      if (
        request.transactionType === 'CREDIT' ||
        request.transactionType === 'DEBIT'
      ) {
        const txnType = request.transactionType === 'CREDIT' ? 'C' : 'D';
        allTransactions = allTransactions.filter(
          (txn) => txn.txnType === txnType,
        );
      }

      if (this.isDevelopment) {
        this.logger.log('Using faker service for development');
        allTransactions =
          this.transactionFakerService.generateMultipleTransactions(
            allTransactions.length,
          );
      }

      return {
        success: true,
        transactions: allTransactions,
        accountNumber: request.accountNumber,
        fromDate,
        toDate,
        transactionType: request.transactionType,
      };
    } catch (error) {
      this.logger.error('Get transactions error:', error);
      return {
        success: false,
        error:
          error instanceof Error ? error.message : 'Unknown error occurred',
        accountNumber: request.accountNumber,
      };
    } finally {
      if (this.driver) {
        this.logger.log('Closing WebDriver');
        await this.driver.quit();
      }
    }
  }
}
