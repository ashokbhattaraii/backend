import { Banks } from './bank.types';

export const banks: Banks[] = [
  {
    name: 'Himalayan Bank Limited',
    code: 'hbl',
    type: 'Corporate',
    url: 'https://ib1.himalayanbank.com/#/login',
    required: ['username', 'password', 'totp'],
  },
  {
    name: 'Citizens Bank International Limited',
    code: 'czbil',
    type: 'Corporate',
    url: 'https://www.ctznbank.com.np/ibanking/corporate/#/login',
    required: ['username', 'password'],
  },
];
