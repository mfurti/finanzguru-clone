import { Module, RequestMethod } from '@nestjs/common'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { ScheduleModule } from '@nestjs/schedule'
import { LoggerModule } from 'nestjs-pino'
import { CommonModule } from './common/common.module'
import { validateEnv } from './config/env.schema'
import { DrizzleModule } from './database/drizzle.module'
import { AccountsModule } from './modules/accounts/accounts.module'
import { AuthModule } from './modules/auth/auth.module'
import { BudgetsModule } from './modules/budgets/budgets.module'
import { CashflowModule } from './modules/cashflow/cashflow.module'
import { AccountAnalysisModule } from './modules/account-analysis/account-analysis.module'
import { ContractsModule } from './modules/contracts/contracts.module'
import { CategoriesModule } from './modules/categories/categories.module'
import { HealthModule } from './modules/health/health.module'
import { ImportModule } from './modules/import/import.module'
import { InsuranceModule } from './modules/insurance/insurance.module'
import { InstrumentsModule } from './modules/instruments/instruments.module'
import { AnalysisModule } from './modules/analysis/analysis.module'
import { DividendsModule } from './modules/dividends/dividends.module'
import { TaxesModule } from './modules/taxes/taxes.module'
import { BenchmarksModule } from './modules/benchmarks/benchmarks.module'
import { WatchlistsModule } from './modules/watchlists/watchlists.module'
import { MarketDataModule } from './modules/market-data/market-data.module'
import { InvestmentsModule } from './modules/investments/investments.module'
import { OverviewModule } from './modules/overview/overview.module'
import { TransactionsModule } from './modules/transactions/transactions.module'
import { LogosModule } from './modules/logos/logos.module'
import { DemoModule } from './modules/demo/demo.module'
import { RefreshModule } from './modules/refresh/refresh.module'
import { TagsModule } from './modules/tags/tags.module'
import { SearchModule } from './modules/search/search.module'
import { SyncModule } from './modules/sources/sync.module'
import { SettingsModule } from './modules/settings/settings.module'
import { BackupModule } from './modules/backup/backup.module'
import { AboutModule } from './modules/about/about.module'

@Module({
  imports: [
    // Daily Scalable sync (004 T009); jobs register only when enabled.
    ScheduleModule.forRoot(),
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      // Tests set their env explicitly; a developer's .env must not leak into them.
      ignoreEnvFile: process.env.NODE_ENV === 'test',
      validate: validateEnv,
    }),
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const env = config.get<string>('NODE_ENV')
        return {
          // Docker polls /api/health every 30 s; keep it out of the request log.
          exclude: [{ method: RequestMethod.GET, path: 'health' }],
          // nestjs-pino defaults to '*', which Nest 11 (path-to-regexp v8) only
          // accepts with a warning; '{*splat}' is the named wildcard it expects.
          forRoutes: [{ path: '{*splat}', method: RequestMethod.ALL }],
          pinoHttp: {
            // LOG_LEVEL lets scripts (e.g. audit:figures) keep the request log quiet.
            level: env === 'test' ? 'silent' : (process.env.LOG_LEVEL ?? 'info'),
            // Never log session cookies or auth headers.
            redact: {
              paths: [
                'req.headers.cookie',
                'req.headers.authorization',
                'res.headers["set-cookie"]',
              ],
              censor: '[redacted]',
            },
            transport:
              env === 'development'
                ? { target: 'pino-pretty', options: { singleLine: true } }
                : undefined,
          },
        }
      },
    }),
    CommonModule,
    DrizzleModule,
    HealthModule,
    SettingsModule,
    AuthModule,
    OverviewModule,
    AccountsModule,
    TransactionsModule,
    TagsModule,
    LogosModule,
    DemoModule,
    BackupModule,
    AboutModule,
    RefreshModule,
    SearchModule,
    SyncModule,
    ImportModule,
    InvestmentsModule,
    CashflowModule,
    AccountAnalysisModule,
    ContractsModule,
    CategoriesModule,
    BudgetsModule,
    InsuranceModule,
    InstrumentsModule,
    AnalysisModule,
    DividendsModule,
    TaxesModule,
    BenchmarksModule,
    WatchlistsModule,
    MarketDataModule,
  ],
})
export class AppModule {}
