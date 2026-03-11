import { Module } from '@nestjs/common';
import { LdkService } from './ldk.service';

@Module({ providers: [LdkService], exports: [LdkService] })
export class LdkModule {}
