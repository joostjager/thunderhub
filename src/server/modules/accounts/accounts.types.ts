import { ParsedAccount } from '../files/files.types';

export type LndAccount = {
  backendType: 'lnd';
  lnd: any;
} & ParsedAccount;

export type LdkAccount = {
  backendType: 'ldk';
  lnd: null;
} & ParsedAccount;

export type EnrichedAccount = LndAccount | LdkAccount;
