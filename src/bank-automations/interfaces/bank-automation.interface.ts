export interface BankAccount {
  accountNumber: string;
  [key: string]: any;
}

export interface TransactionResponse {
  [key: string]: any;
}

export interface AccountsResult {
  success: boolean;
  accounts?: BankAccount[];
  error?: string;
}

export interface TransactionsResult {
  success: boolean;
  transactions?: TransactionResponse;
  accountNumber?: string;
  fromDate?: string;
  toDate?: string;
  transactionType?: string;
  error?: string;
}
