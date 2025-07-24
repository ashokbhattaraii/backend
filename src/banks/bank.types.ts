export interface Banks {
  name: string;
  code: string;
  type: 'Corporate' | 'Individual';
  url: string;
  required: Array<'username' | 'password' | 'totp'>;
}
