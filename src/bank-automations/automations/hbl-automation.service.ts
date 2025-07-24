import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Builder, By, until, WebDriver } from 'selenium-webdriver';
import * as chrome from 'selenium-webdriver/chrome';
import * as otplib from 'otplib';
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
export class HBLAutomationService {
  private readonly logger = new Logger(HBLAutomationService.name);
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
    totp?: string,
  ): Promise<string> {
    const loginUrl = this.configService.get<string>('HIMALAYAN_URL');
    const finalUsername =
      username || this.configService.get<string>('HIMALAYAN_USERNAME');
    const finalPassword =
      password || this.configService.get<string>('HIMALAYAN_PASSWORD');
    const finalTotpSecret =
      totp || this.configService.get<string>('HIMALAYAN_TOTP');

    if (!loginUrl || !finalUsername || !finalPassword || !finalTotpSecret) {
      throw new Error(
        'Missing required credentials (either provided or in environment variables)',
      );
    }

    this.logger.log(`Navigating to ${loginUrl}`);
    await this.driver.get(loginUrl);
    await this.driver.sleep(5000);

    // Find login form elements
    this.logger.log('Locating login form elements');
    const usernameSelector = '#username';
    const passwordSelector = '#password';
    const otpSelector = '#otp';
    const submitButtonSelector = "button[type='submit']";

    // Wait for and fill username
    const usernameField = await this.driver.wait(
      until.elementLocated(By.css(usernameSelector)),
      15000,
    );
    const passwordField = await this.driver.findElement(
      By.css(passwordSelector),
    );

    this.logger.log(`Entering username: ${finalUsername}`);
    await usernameField.sendKeys(finalUsername);

    this.logger.log('Entering password');
    await passwordField.sendKeys(finalPassword);

    // Generate and enter OTP
    try {
      this.logger.log('Generating TOTP code');
      let currentOTP: string = '';
      if (finalTotpSecret.length === 6) {
        currentOTP = finalTotpSecret;
      } else {
        otplib.authenticator.options = { digits: 6 };
        currentOTP = otplib.authenticator.generate(finalTotpSecret);
      }
      this.logger.log(`Generated OTP: ${currentOTP}`);

      const otpField = await this.driver.findElement(By.css(otpSelector));
      this.logger.log('Entering OTP code');
      await otpField.sendKeys(currentOTP);
    } catch {
      this.logger.warn(
        'OTP field not found on initial page, might be on a separate screen',
      );
    }

    // Submit form
    this.logger.log('Submitting login form');
    const submitButton = await this.driver.wait(
      until.elementLocated(By.css(submitButtonSelector)),
      10000,
    );

    await this.driver.wait(until.elementIsEnabled(submitButton), 10000);
    await submitButton.click();
    await this.driver.sleep(5000);

    // Verify login success
    try {
      await this.driver.wait(
        until.elementLocated(By.css('.account-balance')),
        5000,
      );
      this.logger.log('Login successful');
    } catch {
      this.logger.warn(
        'Could not confirm successful login, attempting to continue anyway',
      );
    }

    // Extract token
    this.logger.log('Extracting token from session...');
    const token: string = await this.driver.executeScript(
      `return sessionStorage.getItem("ngStorage-token")`,
    );

    if (!token) {
      throw new Error('Failed to extract authentication token');
    }

    this.logger.log('Token extracted successfully');
    return token.replace(/'/g, '');
  }

  private async fetchAccounts(token: string): Promise<BankAccount[]> {
    this.logger.log('Fetching account information...');

    const response = await fetch(
      'https://ib1.himalayanbank.com/expressBanking-client-web/api/Account/accounts',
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
  ): Promise<TransactionResponse> {
    const userAgent: string = await this.driver.executeScript(
      'return navigator.userAgent',
    );

    const response = await fetch(
      'https://ib1.himalayanbank.com/expressBanking-client-web/api/Account/AcStatement',
      {
        method: 'POST',
        headers: {
          Authorization: token,
          'Content-Type': 'application/json;charset=UTF-8',
          'User-Agent': userAgent,
          Referer: 'https://ib1.himalayanbank.com/',
          Origin: 'https://ib1.himalayanbank.com',
        },
        body: JSON.stringify(payload),
        credentials: 'include',
      },
    );

    if (!response.ok) {
      throw new Error(`Failed to fetch transactions: ${response.statusText}`);
    }
    return (await response.json()) as TransactionResponse;
  }

  async getAccounts(request?: LoginRequestDto): Promise<AccountsResult> {
    try {
      // Initialize WebDriver
      await this.initializeWebDriver();

      // Perform login and get token
      const token = await this.performLogin(
        request?.username,
        request?.password,
        request?.totp,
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

    lastMonth.setMonth(lastMonth.getMonth() - 1);
    lastMonth.setDate(lastMonth.getDate() + 2);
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
      const token = await this.performLogin(
        request.username,
        request.password,
        request.totpSecret,
      );

      const { fromDate, toDate } = this.getDateRange(
        request.fromDate,
        request.toDate,
      );
      const transactionType = request.transactionType || 'ALL';

      // Fetch transactions for the specific account
      this.logger.log(
        `Fetching transactions for account: ${request.accountNumber}`,
      );
      const transactionPayload: TransactionPayloadDto = {
        accountNumber: request.accountNumber,
        accountingEntry: transactionType,
        fromDate,
        toDate,
      };

      let transactions = await this.fetchTransactions(
        token,
        transactionPayload,
      );
      if (this.isDevelopment) {
        this.logger.log('Using faker service for development');
        transactions =
          this.transactionFakerService.generateMultipleTransactions(
            +transactions.length,
          );
      }

      return {
        success: true,
        transactions,
        accountNumber: request.accountNumber,
        fromDate,
        toDate,
        transactionType,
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
