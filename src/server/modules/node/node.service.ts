import { Injectable } from '@nestjs/common';
import EventEmitter from 'events';
import {
  CloseChannelArgs,
  CreateChainAddressArgs,
  CreateInvoiceArgs,
  DiffieHellmanComputeSecretArgs,
  GetChannelsArgs,
  GetForwardsArgs,
  GetIdentityResult,
  GetInvoicesArgs,
  GetPaymentsArgs,
  GrantAccessArgs,
  OpenChannelArgs,
  PayArgs,
  PayViaPaymentDetailsArgs,
  SendToChainAddressArgs,
  UpdateRoutingFeesArgs,
  VerifyBackupsArgs,
} from 'lightning';
import { AccountsService } from '../accounts/accounts.service';
import { EnrichedAccount } from '../accounts/accounts.types';
import { LndService } from './lnd/lnd.service';
import { LdkService } from './ldk/ldk.service';

@Injectable()
export class NodeService {
  constructor(
    private accountsService: AccountsService,
    private lndService: LndService,
    private ldkService: LdkService
  ) {}

  private getBackend(account: EnrichedAccount): LndService | LdkService {
    if (account.backendType === 'ldk') {
      return this.ldkService;
    }
    return this.lndService;
  }

  private getAccountOrThrow(id: string): EnrichedAccount {
    const account = this.accountsService.getAccount(id);
    if (!account) throw new Error('Node account not found');
    return account;
  }

  async getWalletInfo(id: string) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).getWalletInfo(account);
  }

  async getWalletVersion(id: string) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).getWalletVersion(account);
  }

  async getHeight(id: string) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).getHeight(account);
  }

  async getClosedChannels(id: string) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).getClosedChannels(account);
  }

  async getPendingChannels(id: string) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).getPendingChannels(account);
  }

  async getChannels(id: string, options?: Omit<GetChannelsArgs, 'lnd'>) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).getChannels(account, options);
  }

  async getChannelBalance(id: string) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).getChannelBalance(account);
  }

  async getChainBalance(id: string) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).getChainBalance(account);
  }

  async getPendingChainBalance(id: string) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).getPendingChainBalance(account);
  }

  async getNode(id: string, pubkey: string, withoutChannels: boolean) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).getNode(account, pubkey, withoutChannels);
  }

  async verifyBackup(id: string, backup: string) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).verifyBackup(account, backup);
  }

  async verifyBackups(id: string, args: Omit<VerifyBackupsArgs, 'lnd'>) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).verifyBackups(account, args);
  }

  async recoverFundsFromChannels(id: string, backup: string) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).recoverFundsFromChannels(account, backup);
  }

  async getBackups(id: string) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).getBackups(account);
  }

  async verifyMessage(id: string, message: string, signature: string) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).verifyMessage(account, message, signature);
  }

  async signMessage(id: string, message: string) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).signMessage(account, message);
  }

  async grantAccess(id: string, permissions: Omit<GrantAccessArgs, 'lnd'>) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).grantAccess(account, permissions);
  }

  async getNetworkInfo(id: string) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).getNetworkInfo(account);
  }

  async getPeers(id: string) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).getPeers(account);
  }

  async addPeer(
    id: string,
    public_key: string,
    socket: string,
    is_temporary: boolean
  ) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).addPeer(
      account,
      public_key,
      socket,
      is_temporary
    );
  }

  async removePeer(id: string, public_key: string) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).removePeer(account, public_key);
  }

  async getChainTransactions(id: string) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).getChainTransactions(account);
  }

  async getUtxos(id: string) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).getUtxos(account);
  }

  async createChainAddress(
    id: string,
    is_unused = true,
    format: CreateChainAddressArgs['format'] = 'p2wpkh'
  ) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).createChainAddress(
      account,
      is_unused,
      format
    );
  }

  async sendToChainAddress(
    id: string,
    options: Omit<SendToChainAddressArgs, 'lnd'>
  ) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).sendToChainAddress(account, options);
  }

  async diffieHellmanComputeSecret(
    id: string,
    options: Omit<DiffieHellmanComputeSecretArgs, 'lnd'>
  ) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).diffieHellmanComputeSecret(
      account,
      options
    );
  }

  async decodePaymentRequest(id: string, request: string) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).decodePaymentRequest(account, request);
  }

  async pay(id: string, options: Omit<PayArgs, 'lnd'>) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).pay(account, options);
  }

  async createInvoice(id: string, options: Omit<CreateInvoiceArgs, 'lnd'>) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).createInvoice(account, options);
  }

  async getChannel(id: string, channel_id: string) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).getChannel(account, channel_id);
  }

  async closeChannel(id: string, options: Omit<CloseChannelArgs, 'lnd'>) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).closeChannel(account, options);
  }

  async openChannel(id: string, options: Omit<OpenChannelArgs, 'lnd'>) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).openChannel(account, options);
  }

  async updateRoutingFees(
    id: string,
    options: Omit<UpdateRoutingFeesArgs, 'lnd'>
  ) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).updateRoutingFees(account, options);
  }

  async getForwards(id: string, options: Omit<GetForwardsArgs, 'lnd'>) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).getForwards(account, options);
  }

  async getPayments(id: string, options: Omit<GetPaymentsArgs, 'lnd'>) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).getPayments(account, options);
  }

  async getInvoices(id: string, options: Omit<GetInvoicesArgs, 'lnd'>) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).getInvoices(account, options);
  }

  async payViaPaymentDetails(
    id: string,
    options: Omit<PayViaPaymentDetailsArgs, 'lnd' | 'routes'>
  ) {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).payViaPaymentDetails(account, options);
  }

  subscribeToInvoice(id: string, invoice: string): EventEmitter {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).subscribeToInvoice(account, invoice);
  }

  async getIdentity(id: string): Promise<GetIdentityResult> {
    const account = this.getAccountOrThrow(id);
    return this.getBackend(account).getIdentity(account);
  }
}
