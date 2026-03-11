import crypto from 'crypto';
import https from 'https';
import http from 'http';
import path from 'path';
import protobuf from 'protobufjs';

let protoRoot: protobuf.Root | null = null;

async function getProtoRoot(): Promise<protobuf.Root> {
  if (protoRoot) return protoRoot;

  const protoDir = path.resolve(
    process.cwd(),
    '../ldk-server/ldk-server-protos/src/proto'
  );
  protoRoot = await protobuf.load([
    path.join(protoDir, 'types.proto'),
    path.join(protoDir, 'api.proto'),
    path.join(protoDir, 'error.proto'),
  ]);
  return protoRoot;
}

export class LdkClient {
  private baseUrl: string;
  private apiKey: string;
  private agent?: https.Agent;
  private isHttps: boolean;

  constructor(baseUrl: string, apiKey: string, certPem?: string) {
    const normalizedUrl = baseUrl.replace(/\/$/, '');
    this.isHttps =
      normalizedUrl.startsWith('https://') ||
      (!normalizedUrl.startsWith('http://') && !!certPem);

    if (
      !normalizedUrl.startsWith('http://') &&
      !normalizedUrl.startsWith('https://')
    ) {
      this.baseUrl = `${this.isHttps ? 'https' : 'http'}://${normalizedUrl}`;
    } else {
      this.baseUrl = normalizedUrl;
    }

    this.apiKey = apiKey;

    if (this.isHttps) {
      this.agent = certPem
        ? new https.Agent({ ca: certPem })
        : new https.Agent({ rejectUnauthorized: false });
    }
  }

  private computeHmac(timestamp: number, body: Buffer): string {
    const timestampBytes = Buffer.alloc(8);
    timestampBytes.writeBigUInt64BE(BigInt(timestamp));

    const payload = Buffer.concat([timestampBytes, body]);
    const hmac = crypto.createHmac('sha256', this.apiKey);
    hmac.update(payload);
    return hmac.digest('hex');
  }

  async post<Res>(
    path: string,
    requestType: string,
    responseType: string,
    body: Record<string, unknown>
  ): Promise<Res> {
    const root = await getProtoRoot();
    const ReqType = root.lookupType(requestType);
    const ResType = root.lookupType(responseType);

    const errMsg = ReqType.verify(body);
    if (errMsg) throw new Error(`Invalid request for ${requestType}: ${errMsg}`);

    const bodyBuf = Buffer.from(ReqType.encode(ReqType.create(body)).finish());

    const url = `${this.baseUrl}${path}`;
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = this.computeHmac(timestamp, bodyBuf);

    return new Promise<Res>((resolve, reject) => {
      const parsed = new URL(url);
      const transport = this.isHttps ? https : http;

      const options: https.RequestOptions = {
        hostname: parsed.hostname,
        port: parsed.port,
        path: parsed.pathname,
        method: 'POST',
        headers: {
          'Content-Type': 'application/octet-stream',
          'Content-Length': bodyBuf.length,
          'X-Auth': `HMAC ${timestamp}:${signature}`,
        },
        ...(this.agent ? { agent: this.agent } : {}),
      };

      const req = transport.request(options, res => {
        const chunks: Buffer[] = [];
        res.on('data', chunk => chunks.push(chunk));
        res.on('end', () => {
          const responseBytes = Buffer.concat(chunks);

          if (
            res.statusCode &&
            (res.statusCode < 200 || res.statusCode >= 300)
          ) {
            let errorMsg: string;
            try {
              const ErrorResponse = root.lookupType('error.ErrorResponse');
              const errResp = ErrorResponse.decode(responseBytes);
              const errObj = ErrorResponse.toObject(errResp);
              errorMsg = (errObj as any).message || `status ${res.statusCode}`;
            } catch {
              errorMsg = responseBytes.toString('utf-8') || `status ${res.statusCode}`;
            }
            reject(
              new Error(
                `LDK server error ${res.statusCode}: ${errorMsg} (${path})`
              )
            );
            return;
          }

          if (responseBytes.length === 0) {
            resolve({} as Res);
            return;
          }

          try {
            const decoded = ResType.decode(responseBytes);
            const obj = ResType.toObject(decoded, {
              longs: Number,
              defaults: true,
            });
            resolve(obj as Res);
          } catch (e) {
            reject(
              new Error(
                `Failed to decode ${responseType}: ${e instanceof Error ? e.message : e} (${path})`
              )
            );
          }
        });
      });

      req.on('error', err => {
        reject(
          new Error(`LDK server connection error: ${err.message} (${path})`)
        );
      });

      if (bodyBuf.length > 0) {
        req.write(bodyBuf);
      }
      req.end();
    });
  }
}
