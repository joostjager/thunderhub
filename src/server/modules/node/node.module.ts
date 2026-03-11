import { Module } from '@nestjs/common';
import { AccountsModule } from '../accounts/accounts.module';
import { LndModule } from './lnd/lnd.module';
import { LdkModule } from './ldk/ldk.module';
import { NodeService } from './node.service';

@Module({
  imports: [LndModule, LdkModule, AccountsModule],
  providers: [NodeService],
  exports: [NodeService],
})
export class NodeModule {}
