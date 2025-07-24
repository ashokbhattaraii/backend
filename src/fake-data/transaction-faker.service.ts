/* eslint-disable @typescript-eslint/no-unsafe-argument */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { Injectable } from '@nestjs/common';
import { faker } from '@faker-js/faker';

export interface Transaction {
  pstdDate: string;
  txnCurrencyCode: string;
  description: string;
  txnType: 'C' | 'D';
  debitAmount: number;
  creditAmount: number;
  balanceAmount: number;
  chequeNumber: string | null;
  txnAmount: string;
  txnDate: string;
  txnId: string;
}

@Injectable()
export class TransactionFakerService {
  private ewalletProviders = ['eSewa', 'Khalti', 'IME Pay', 'PrabhuPay'];
  private purposes = [
    'pizza party',
    'swimming class',
    'mobile recharge',
    'electricity bill',
    'internet bill',
    'room rent',
    'petrol',
  ];

  private generateDescription(isCredit: boolean): string {
    if (isCredit) {
      const company = faker.company.name().toUpperCase();
      return `CIPS/ACCOUNTFT:${faker.person.fullName()}/${company}`;
    } else {
      const provider = faker.helpers.arrayElement(this.ewalletProviders);
      const mobile = faker.phone.number();
      const purpose = faker.helpers.arrayElement(this.purposes);
      return `MOS:${provider}:${mobile}:${purpose}`;
    }
  }

  generateTransaction(previousBalance = 0): Transaction {
    const isCredit = faker.datatype.boolean();
    const amount = parseFloat(
      faker.finance.amount({ min: 1000, max: 50000, dec: 2 }),
    );
    const txnType = isCredit ? 'C' : 'D';
    const creditAmount = isCredit ? amount : 0;
    const debitAmount = isCredit ? 0 : amount;
    const balanceAmount = isCredit
      ? previousBalance + amount
      : previousBalance - amount;

    // Fix: Properly handle the date generation and add type safety
    let date: Date;
    try {
      const recentDate = faker.date.recent({ days: 10 });
      // Type guard to ensure we have a Date object
      if (recentDate instanceof Date && !isNaN(recentDate.getTime())) {
        date = recentDate;
      } else {
        // Fallback to current date if faker returns invalid date
        date = new Date();
      }
    } catch {
      // Fallback to current date if faker throws an error
      date = new Date();
    }

    // Safe date formatting
    const formatDate = (dateObj: Date): string => {
      try {
        return dateObj.toISOString().split('T')[0];
      } catch {
        // Fallback formatting if toISOString fails
        return (
          dateObj.getFullYear() +
          '-' +
          String(dateObj.getMonth() + 1).padStart(2, '0') +
          '-' +
          String(dateObj.getDate()).padStart(2, '0')
        );
      }
    };

    // Safe number generation with fallback
    const generateTxnId = (): string => {
      try {
        const randomNum = faker.number.int({ min: 1000, max: 9999 });
        return `CB${randomNum}`;
      } catch {
        // Fallback to random number if faker fails
        const fallbackNum = Math.floor(Math.random() * 9000) + 1000;
        return `CB${fallbackNum}`;
      }
    };

    return {
      pstdDate: formatDate(date),
      txnCurrencyCode: 'NPR',
      description: this.generateDescription(isCredit),
      txnType,
      debitAmount: parseFloat(debitAmount.toFixed(2)),
      creditAmount: parseFloat(creditAmount.toFixed(2)),
      balanceAmount: parseFloat(balanceAmount.toFixed(2)),
      chequeNumber: null,
      txnAmount: amount.toFixed(2),
      txnDate: formatDate(date),
      txnId: generateTxnId(),
    };
  }

  generateMultipleTransactions(
    count = 10,
    startingBalance = 100000,
  ): Transaction[] {
    let balance = startingBalance;
    const transactions: Transaction[] = [];

    for (let i = 0; i < count; i++) {
      const txn = this.generateTransaction(balance);
      balance = txn.balanceAmount;
      transactions.push(txn);
    }

    return transactions;
  }
}
