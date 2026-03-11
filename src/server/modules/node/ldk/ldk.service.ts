import { Injectable } from '@nestjs/common';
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
import { EnrichedAccount } from '../../accounts/accounts.types';
import { LdkClient } from './ldk.client';

@Injectable()
export class LdkService {
  private clients = new Map<string, LdkClient>();

  private getClient(account: EnrichedAccount): LdkClient {
    let client = this.clients.get(account.hash);
    if (!client) {
      client = new LdkClient(
        account.socket,
        account.apiKey,
        account.cert || undefined
      );
      this.clients.set(account.hash, client);
    }
    return client;
  }

  private async getNodeInfo(account: EnrichedAccount) {
    const client = this.getClient(account);
    return client.post<any>(
      '/GetNodeInfo',
      'api.GetNodeInfoRequest',
      'api.GetNodeInfoResponse',
      {}
    );
  }

  private async getBalances(account: EnrichedAccount) {
    const client = this.getClient(account);
    return client.post<any>(
      '/GetBalances',
      'api.GetBalancesRequest',
      'api.GetBalancesResponse',
      {}
    );
  }

  private async listChannels(account: EnrichedAccount) {
    const client = this.getClient(account);
    return client.post<any>(
      '/ListChannels',
      'api.ListChannelsRequest',
      'api.ListChannelsResponse',
      {}
    );
  }

  async getWalletInfo(account: EnrichedAccount) {
    const info = await this.getNodeInfo(account);

    return {
      alias: info.nodeAlias || '',
      public_key: info.nodeId,
      active_channels_count: 0,
      chains: ['bitcoin'],
      color: '#000000',
      current_block_hash: info.currentBestBlock?.blockHash || '',
      current_block_height: info.currentBestBlock?.height || 0,
      features: [] as {
        bit: number;
        is_known: boolean;
        is_required: boolean;
        type: string;
      }[],
      is_synced_to_chain: true,
      is_synced_to_graph: true,
      latest_block_at: new Date().toISOString(),
      peers_count: 0,
      pending_channels_count: 0,
      uris: (info.nodeUris || []) as string[],
      version: '',
    };
  }

  async getIdentity(account: EnrichedAccount): Promise<GetIdentityResult> {
    const info = await this.getNodeInfo(account);
    return { public_key: info.nodeId };
  }

  async getWalletVersion(_account: EnrichedAccount): Promise<never> {
    throw new Error(
      'getWalletVersion is not supported for LDK server backends'
    );
  }

  async getHeight(account: EnrichedAccount) {
    const info = await this.getNodeInfo(account);
    return {
      current_block_hash: info.currentBestBlock?.blockHash || '',
      current_block_height: info.currentBestBlock?.height || 0,
    };
  }

  async getClosedChannels(_account: EnrichedAccount) {
    return { channels: [] };
  }

  async getPendingChannels(account: EnrichedAccount) {
    const res = await this.listChannels(account);

    const pending = (res.channels || [])
      .filter((ch: any) => !ch.isChannelReady)
      .map((ch: any) => this.mapChannelToPending(ch));

    return { pending_channels: pending };
  }

  async getChannels(
    account: EnrichedAccount,
    _options?: Omit<GetChannelsArgs, 'lnd'>
  ) {
    const res = await this.listChannels(account);

    const channels = (res.channels || [])
      .filter((ch: any) => ch.isChannelReady)
      .map((ch: any) => this.mapChannel(ch));

    return { channels };
  }

  async getChannelBalance(account: EnrichedAccount) {
    const balances = await this.getBalances(account);

    return {
      channel_balance: balances.totalLightningBalanceSats || 0,
      channel_balance_mtokens: String(
        (balances.totalLightningBalanceSats || 0) * 1000
      ),
      pending_balance: 0,
      pending_inbound: 0,
      inbound: 0,
      inbound_mtokens: '0',
      unsettled_balance: 0,
      unsettled_balance_mtokens: '0',
    };
  }

  async getChainBalance(account: EnrichedAccount) {
    const balances = await this.getBalances(account);

    return {
      chain_balance: balances.spendableOnchainBalanceSats || 0,
    };
  }

  async getPendingChainBalance(account: EnrichedAccount) {
    const balances = await this.getBalances(account);

    return {
      pending_chain_balance:
        (balances.totalOnchainBalanceSats || 0) -
        (balances.spendableOnchainBalanceSats || 0),
    };
  }

  async getNode(
    _account: EnrichedAccount,
    _publicKey: string,
    _isOmittingChannels: boolean
  ): Promise<never> {
    throw new Error('getNode is not supported for LDK server backends');
  }

  async verifyBackup(
    _account: EnrichedAccount,
    _backup: string
  ): Promise<never> {
    throw new Error('verifyBackup is not supported for LDK server backends');
  }

  async verifyBackups(
    _account: EnrichedAccount,
    _args: Omit<VerifyBackupsArgs, 'lnd'>
  ): Promise<never> {
    throw new Error('verifyBackups is not supported for LDK server backends');
  }

  async recoverFundsFromChannels(
    _account: EnrichedAccount,
    _backup: string
  ): Promise<never> {
    throw new Error(
      'recoverFundsFromChannels is not supported for LDK server backends'
    );
  }

  async getBackups(_account: EnrichedAccount): Promise<never> {
    throw new Error('getBackups is not supported for LDK server backends');
  }

  async verifyMessage(
    account: EnrichedAccount,
    message: string,
    signature: string
  ) {
    const client = this.getClient(account);
    const info = await this.getNodeInfo(account);

    const res = await client.post<any>(
      '/VerifySignature',
      'api.VerifySignatureRequest',
      'api.VerifySignatureResponse',
      {
        message: Buffer.from(message, 'utf-8'),
        signature,
        publicKey: info.nodeId,
      }
    );

    return {
      signed_by: res.valid ? info.nodeId : '',
    };
  }

  async signMessage(account: EnrichedAccount, message: string) {
    const client = this.getClient(account);

    const res = await client.post<any>(
      '/SignMessage',
      'api.SignMessageRequest',
      'api.SignMessageResponse',
      { message: Buffer.from(message, 'utf-8') }
    );

    return { signature: res.signature };
  }

  async grantAccess(
    _account: EnrichedAccount,
    _permissions: Omit<GrantAccessArgs, 'lnd'>
  ): Promise<never> {
    throw new Error(
      'grantAccess is not supported for LDK server backends. LDK server uses API keys.'
    );
  }

  async getNetworkInfo(_account: EnrichedAccount): Promise<never> {
    throw new Error(
      'getNetworkInfo is not supported for LDK server backends'
    );
  }

  async getPeers(_account: EnrichedAccount): Promise<never> {
    throw new Error('getPeers is not supported for LDK server backends');
  }

  async addPeer(
    account: EnrichedAccount,
    public_key: string,
    socket: string,
    _is_temporary: boolean
  ) {
    const client = this.getClient(account);
    await client.post<any>(
      '/ConnectPeer',
      'api.ConnectPeerRequest',
      'api.ConnectPeerResponse',
      { nodePubkey: public_key, address: socket, persist: true }
    );
    return {};
  }

  async removePeer(account: EnrichedAccount, public_key: string) {
    const client = this.getClient(account);
    await client.post<any>(
      '/DisconnectPeer',
      'api.DisconnectPeerRequest',
      'api.DisconnectPeerResponse',
      { nodePubkey: public_key }
    );
    return {};
  }

  async getChainTransactions(_account: EnrichedAccount): Promise<never> {
    throw new Error(
      'getChainTransactions is not supported for LDK server backends'
    );
  }

  async getUtxos(_account: EnrichedAccount): Promise<never> {
    throw new Error('getUtxos is not supported for LDK server backends');
  }

  async createChainAddress(
    account: EnrichedAccount,
    _is_unused: boolean,
    _format: CreateChainAddressArgs['format']
  ) {
    const client = this.getClient(account);
    const res = await client.post<any>(
      '/OnchainReceive',
      'api.OnchainReceiveRequest',
      'api.OnchainReceiveResponse',
      {}
    );
    return { address: res.address };
  }

  async sendToChainAddress(
    account: EnrichedAccount,
    options: Omit<SendToChainAddressArgs, 'lnd'>
  ) {
    const client = this.getClient(account);
    const res = await client.post<any>(
      '/OnchainSend',
      'api.OnchainSendRequest',
      'api.OnchainSendResponse',
      {
        address: options.address,
        amountSats: options.tokens,
        sendAll: options.is_send_all,
      }
    );
    return {
      confirmation_count: 0,
      id: res.txid,
      is_confirmed: false,
      is_outgoing: true,
      tokens: options.tokens || 0,
    };
  }

  async diffieHellmanComputeSecret(
    _account: EnrichedAccount,
    _options: Omit<DiffieHellmanComputeSecretArgs, 'lnd'>
  ): Promise<never> {
    throw new Error(
      'diffieHellmanComputeSecret is not supported for LDK server backends'
    );
  }

  async decodePaymentRequest(
    _account: EnrichedAccount,
    _request: string
  ): Promise<never> {
    throw new Error(
      'decodePaymentRequest is not supported for LDK server backends'
    );
  }

  async pay(account: EnrichedAccount, options: Omit<PayArgs, 'lnd'>) {
    const client = this.getClient(account);
    const res = await client.post<any>(
      '/Bolt11Send',
      'api.Bolt11SendRequest',
      'api.Bolt11SendResponse',
      {
        invoice: options.request,
        amountMsat: options.tokens ? options.tokens * 1000 : undefined,
      }
    );

    return {
      confirmed_at: new Date().toISOString(),
      fee: 0,
      fee_mtokens: '0',
      hops: [],
      id: res.paymentId,
      is_confirmed: true,
      is_outgoing: true,
      mtokens: options.tokens ? String(options.tokens * 1000) : '0',
      safe_fee: 0,
      safe_tokens: options.tokens || 0,
      secret: '',
      tokens: options.tokens || 0,
    };
  }

  async createInvoice(
    account: EnrichedAccount,
    options: Omit<CreateInvoiceArgs, 'lnd'>
  ) {
    const client = this.getClient(account);
    const amountMsat = options.tokens
      ? options.tokens * 1000
      : options.mtokens
        ? Number(options.mtokens)
        : 0;

    const res = await client.post<any>(
      '/Bolt11Receive',
      'api.Bolt11ReceiveRequest',
      'api.Bolt11ReceiveResponse',
      {
        description: options.description
          ? { direct: options.description }
          : undefined,
        amountMsat: amountMsat || undefined,
        expirySecs: options.expires_at
          ? Math.floor(
              (new Date(options.expires_at).getTime() - Date.now()) / 1000
            )
          : 86400,
      }
    );

    return {
      chain_address: undefined,
      created_at: new Date().toISOString(),
      description: options.description || '',
      id: '',
      mtokens: String(amountMsat),
      payment: '',
      request: res.invoice,
      secret: '',
      tokens: options.tokens || Math.floor(amountMsat / 1000),
    };
  }

  async getChannel(_account: EnrichedAccount, _id: string): Promise<never> {
    throw new Error('getChannel is not supported for LDK server backends');
  }

  async closeChannel(
    account: EnrichedAccount,
    options: Omit<CloseChannelArgs, 'lnd'>
  ) {
    const client = this.getClient(account);

    const channelId = options.id || '';
    const [userChannelId, counterpartyNodeId] = channelId.includes(':')
      ? channelId.split(':')
      : [options.transaction_id, channelId];

    if (options.is_force_close) {
      await client.post<any>(
        '/ForceCloseChannel',
        'api.ForceCloseChannelRequest',
        'api.ForceCloseChannelResponse',
        {
          userChannelId: userChannelId || '',
          counterpartyNodeId: counterpartyNodeId || '',
        }
      );
    } else {
      await client.post<any>(
        '/CloseChannel',
        'api.CloseChannelRequest',
        'api.CloseChannelResponse',
        {
          userChannelId: userChannelId || '',
          counterpartyNodeId: counterpartyNodeId || '',
        }
      );
    }

    return {
      transaction_id: '',
      transaction_vout: 0,
    };
  }

  async openChannel(
    account: EnrichedAccount,
    options: Omit<OpenChannelArgs, 'lnd'>
  ) {
    const client = this.getClient(account);

    let nodePubkey = options.partner_public_key;
    let address = options.partner_socket || '';

    if (nodePubkey.includes('@')) {
      const parts = nodePubkey.split('@');
      nodePubkey = parts[0];
      address = parts[1];
    }

    const res = await client.post<any>(
      '/OpenChannel',
      'api.OpenChannelRequest',
      'api.OpenChannelResponse',
      {
        nodePubkey,
        address,
        channelAmountSats: options.local_tokens || 0,
        pushToCounterpartyMsat: options.give_tokens
          ? options.give_tokens * 1000
          : undefined,
        announceChannel: !options.is_private,
      }
    );

    return {
      transaction_id: '',
      transaction_vout: 0,
      id: res.userChannelId,
    };
  }

  async updateRoutingFees(
    account: EnrichedAccount,
    options: Omit<UpdateRoutingFeesArgs, 'lnd'>
  ) {
    const client = this.getClient(account);

    if (!options.transaction_id) {
      throw new Error(
        'updateRoutingFees for LDK requires a specific channel (transaction_id:counterparty_node_id)'
      );
    }

    const [userChannelId, counterpartyNodeId] = (
      options.transaction_id || ''
    ).includes(':')
      ? (options.transaction_id || '').split(':')
      : [options.transaction_id, ''];

    await client.post<any>(
      '/UpdateChannelConfig',
      'api.UpdateChannelConfigRequest',
      'api.UpdateChannelConfigResponse',
      {
        userChannelId: userChannelId || '',
        counterpartyNodeId: counterpartyNodeId || '',
        channelConfig: {
          forwardingFeeProportionalMillionths: options.fee_rate || 0,
          forwardingFeeBaseMsat: options.base_fee_mtokens
            ? Number(options.base_fee_mtokens)
            : 0,
          cltvExpiryDelta: options.cltv_delta || 40,
        },
      }
    );

    return {};
  }

  async getForwards(
    account: EnrichedAccount,
    _options: Omit<GetForwardsArgs, 'lnd'>
  ) {
    const client = this.getClient(account);
    const res = await client.post<any>(
      '/ListForwardedPayments',
      'api.ListForwardedPaymentsRequest',
      'api.ListForwardedPaymentsResponse',
      {}
    );

    const forwards = (res.forwardedPayments || []).map((p: any) => ({
      created_at: new Date().toISOString(),
      fee: Math.floor((p.totalFeeEarnedMsat || 0) / 1000),
      fee_mtokens: String(p.totalFeeEarnedMsat || 0),
      incoming_channel: p.prevChannelId || '',
      mtokens: String(p.totalFeeEarnedMsat || 0),
      outgoing_channel: p.nextChannelId || '',
      tokens: Math.floor((p.totalFeeEarnedMsat || 0) / 1000),
    }));

    return { forwards, next: undefined };
  }

  async getPayments(
    account: EnrichedAccount,
    _options: Omit<GetPaymentsArgs, 'lnd'>
  ) {
    const client = this.getClient(account);
    const res = await client.post<any>(
      '/ListPayments',
      'api.ListPaymentsRequest',
      'api.ListPaymentsResponse',
      {}
    );

    // protobuf enum: INBOUND=0, OUTBOUND=1
    const payments = (res.payments || [])
      .filter((p: any) => p.direction === 1)
      .map((p: any) => ({
        attempts: [],
        confirmed_at: p.latestUpdateTimestamp
          ? new Date(p.latestUpdateTimestamp * 1000).toISOString()
          : undefined,
        created_at: p.latestUpdateTimestamp
          ? new Date(p.latestUpdateTimestamp * 1000).toISOString()
          : new Date().toISOString(),
        destination: '',
        fee: 0,
        fee_mtokens: '0',
        hops: [],
        id: p.id,
        is_confirmed: p.status === 1, // SUCCEEDED=1
        is_outgoing: true,
        mtokens: String(p.amountMsat || 0),
        request: undefined,
        safe_fee: 0,
        safe_tokens: p.amountMsat ? Math.floor(p.amountMsat / 1000) : 0,
        secret: '',
        tokens: p.amountMsat ? Math.floor(p.amountMsat / 1000) : 0,
      }));

    return { payments, next: undefined };
  }

  async getInvoices(
    account: EnrichedAccount,
    _options: Omit<GetInvoicesArgs, 'lnd'>
  ) {
    const client = this.getClient(account);
    const res = await client.post<any>(
      '/ListPayments',
      'api.ListPaymentsRequest',
      'api.ListPaymentsResponse',
      {}
    );

    // protobuf enum: INBOUND=0, OUTBOUND=1
    const invoices = (res.payments || [])
      .filter((p: any) => p.direction === 0)
      .map((p: any) => ({
        chain_address: undefined,
        confirmed_at: p.latestUpdateTimestamp
          ? new Date(p.latestUpdateTimestamp * 1000).toISOString()
          : undefined,
        created_at: p.latestUpdateTimestamp
          ? new Date(p.latestUpdateTimestamp * 1000).toISOString()
          : new Date().toISOString(),
        description: '',
        description_hash: undefined,
        expires_at: '',
        features: [],
        id: p.id,
        is_canceled: p.status === 2, // FAILED=2
        is_confirmed: p.status === 1, // SUCCEEDED=1
        is_held: false,
        is_private: false,
        is_push: false,
        mtokens: String(p.amountMsat || 0),
        payment: '',
        payments: [],
        received: p.amountMsat ? Math.floor(p.amountMsat / 1000) : 0,
        received_mtokens: String(p.amountMsat || 0),
        request: undefined,
        secret: '',
        tokens: p.amountMsat ? Math.floor(p.amountMsat / 1000) : 0,
      }));

    return { invoices, next: undefined };
  }

  async payViaPaymentDetails(
    account: EnrichedAccount,
    options: Omit<PayViaPaymentDetailsArgs, 'lnd' | 'routes'>
  ) {
    const client = this.getClient(account);
    const amountMsat = options.mtokens
      ? Number(options.mtokens)
      : (options.tokens || 0) * 1000;

    const res = await client.post<any>(
      '/SpontaneousSend',
      'api.SpontaneousSendRequest',
      'api.SpontaneousSendResponse',
      {
        amountMsat,
        nodeId: options.destination,
      }
    );

    return {
      confirmed_at: new Date().toISOString(),
      fee: 0,
      fee_mtokens: '0',
      hops: [],
      id: res.paymentId,
      is_confirmed: true,
      is_outgoing: true,
      mtokens: String(amountMsat),
      safe_fee: 0,
      safe_tokens: Math.floor(amountMsat / 1000),
      secret: '',
      tokens: Math.floor(amountMsat / 1000),
    };
  }

  subscribeToInvoice(_account: EnrichedAccount, _id: string): never {
    throw new Error(
      'subscribeToInvoice is not supported for LDK server backends'
    );
  }

  private mapChannel(ch: any) {
    const localBalance = Math.floor((ch.outboundCapacityMsat || 0) / 1000);
    const remoteBalance = Math.floor((ch.inboundCapacityMsat || 0) / 1000);

    return {
      capacity: ch.channelValueSats || 0,
      commit_transaction_fee: 0,
      commit_transaction_weight: 0,
      cooperative_close_address: undefined,
      id: ch.channelId || '',
      is_active: ch.isUsable || false,
      is_closing: false,
      is_opening: false,
      is_partner_initiated: !ch.isOutbound,
      is_private: !ch.isAnnounced,
      is_static_remote_key: false,
      local_balance: localBalance,
      local_csv: 144,
      local_dust: 546,
      local_given: 0,
      local_max_htlcs: 483,
      local_max_pending_mtokens: '0',
      local_min_htlc_mtokens: '0',
      local_reserve: ch.unspendablePunishmentReserve || 0,
      other_ids: [] as string[],
      partner_public_key: ch.counterpartyNodeId || '',
      past_states: 0,
      pending_payments: [] as {
        id: string;
        is_outgoing: boolean;
        timeout: number;
        tokens: number;
      }[],
      received: 0,
      remote_balance: remoteBalance,
      remote_csv: 144,
      remote_dust: 546,
      remote_given: 0,
      remote_max_htlcs: 483,
      remote_max_pending_mtokens: '0',
      remote_min_htlc_mtokens: '0',
      remote_reserve: 0,
      sent: 0,
      time_offline: 0,
      time_online: 0,
      transaction_id: ch.fundingTxo?.txid || '',
      transaction_vout: ch.fundingTxo?.vout ?? 0,
      type: 'anchor',
      unsettled_balance: 0,
      user_channel_id: ch.userChannelId || '',
    };
  }

  private mapChannelToPending(ch: any) {
    return {
      capacity: ch.channelValueSats || 0,
      close_transaction_id: undefined,
      is_active: false,
      is_closing: false,
      is_opening: true,
      is_timelocked: false,
      is_partner_initiated: !ch.isOutbound,
      is_private: !ch.isAnnounced,
      local_balance: Math.floor((ch.outboundCapacityMsat || 0) / 1000),
      local_reserve: ch.unspendablePunishmentReserve || 0,
      partner_public_key: ch.counterpartyNodeId || '',
      pending_balance: 0,
      pending_payments: [],
      received: 0,
      recovered_tokens: undefined,
      remote_balance: Math.floor((ch.inboundCapacityMsat || 0) / 1000),
      remote_reserve: 0,
      sent: 0,
      timelock_expiration: undefined,
      transaction_fee: undefined,
      transaction_id: ch.fundingTxo?.txid || '',
      transaction_vout: ch.fundingTxo?.vout ?? 0,
      transaction_weight: undefined,
    };
  }
}
