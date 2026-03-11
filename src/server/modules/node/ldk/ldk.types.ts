// Request/response types for ldk-server REST API

export interface GetNodeInfoRequest {}

export interface GetNodeInfoResponse {
  node_id: string;
  current_best_block: {
    block_hash: string;
    height: number;
  };
  node_alias?: string;
}

export interface ListChannelsRequest {}

export interface LdkChannel {
  channel_id: string;
  counterparty_node_id: string;
  funding_txo?: {
    txid: string;
    vout: number;
  };
  channel_value_sats: number;
  unspendable_punishment_reserve?: number;
  user_channel_id: string;
  balance_msat: number;
  outbound_capacity_msat: number;
  inbound_capacity_msat: number;
  confirmations_required?: number;
  confirmations?: number;
  is_outbound: boolean;
  is_channel_ready: boolean;
  is_usable: boolean;
  is_announced: boolean;
  channel_config?: LdkChannelConfig;
}

export interface LdkChannelConfig {
  forwarding_fee_proportional_millionths: number;
  forwarding_fee_base_msat: number;
  cltv_expiry_delta: number;
  max_dust_htlc_exposure_msat?: number;
  force_close_avoidance_max_fee_rate_sats_per_1000_weight?: number;
}

export interface ListChannelsResponse {
  channels: LdkChannel[];
}

export interface GetBalancesRequest {}

export interface GetBalancesResponse {
  total_onchain_balance_sats: number;
  spendable_onchain_balance_sats: number;
  total_lightning_balance_sats: number;
}

export interface OpenChannelRequest {
  node_pubkey: string;
  address: string;
  channel_amount_sats: number;
  push_to_counterparty_msat?: number;
  announce_channel?: boolean;
}

export interface OpenChannelResponse {
  user_channel_id: string;
}

export interface CloseChannelRequest {
  user_channel_id: string;
  counterparty_node_id: string;
}

export interface CloseChannelResponse {}

export interface ForceCloseChannelRequest {
  user_channel_id: string;
  counterparty_node_id: string;
}

export interface ForceCloseChannelResponse {}

export interface Bolt11ReceiveRequest {
  description: string;
  amount_msat: number;
  expiry_secs?: number;
}

export interface Bolt11ReceiveResponse {
  invoice: string;
}

export interface Bolt11SendRequest {
  invoice: string;
  amount_msat?: number;
}

export interface Bolt11SendResponse {
  payment_id: string;
}

export interface OnchainReceiveRequest {}

export interface OnchainReceiveResponse {
  address: string;
}

export interface OnchainSendRequest {
  address: string;
  amount_sats?: number;
  send_all?: boolean;
}

export interface OnchainSendResponse {
  txid: string;
}

export interface SignMessageRequest {
  message: number[];
}

export interface SignMessageResponse {
  signature: string;
}

export interface VerifySignatureRequest {
  message: number[];
  signature: string;
  public_key: string;
}

export interface VerifySignatureResponse {
  is_valid: boolean;
}

export interface ConnectPeerRequest {
  node_pubkey: string;
  address: string;
}

export interface ConnectPeerResponse {}

export interface DisconnectPeerRequest {
  node_pubkey: string;
}

export interface DisconnectPeerResponse {}

export interface ListForwardedPaymentsRequest {
  status?: string;
}

export interface ForwardedPayment {
  total_fee_earned_msat: number;
  inbound_channel_id?: string;
  outbound_channel_id?: string;
  claim_from_onchain_tx?: string;
}

export interface ListForwardedPaymentsResponse {
  payments: ForwardedPayment[];
}

export interface LdkPayment {
  id: string;
  kind: string;
  amount_msat?: number;
  direction: 'inbound' | 'outbound';
  status: string;
  latest_update_timestamp?: number;
}

export interface ListPaymentsRequest {}

export interface ListPaymentsResponse {
  payments: LdkPayment[];
}

export interface UpdateChannelConfigRequest {
  user_channel_id: string;
  counterparty_node_id: string;
  channel_config: LdkChannelConfig;
}

export interface UpdateChannelConfigResponse {}

export interface GetPaymentDetailsRequest {
  payment_id: string;
}

export interface GetPaymentDetailsResponse {
  payment: LdkPayment;
}
