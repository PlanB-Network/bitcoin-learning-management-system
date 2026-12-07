import fs from 'node:fs';
import process from 'node:process';

import type { PostgresClientConfig } from '@blms/database';
import type {
  GitHubSyncConfig,
  GroqConfig,
  OpenTimestampsConfig,
  S3Config,
  SendGridConfig,
  SessionConfig,
  StripeConfig,
  SwissBitcoinPayConfig,
  TypesenseConfig,
} from '@blms/types';

function getenv<
  T,
  R = T extends unknown ? string : T extends null ? string | null : T,
>(name: string, fallback?: T): R {
  const value = process.env[name] ?? '';

  // If the value is empty and no fallback is provided, throw an error
  if (!value && fallback === undefined) {
    throw new Error(`Missing mandatory value for "${name}"`);
  }

  // If the value is empty and a fallback is provided, log a warning
  if (!value) {
    console.warn(
      `[config] No value found for ${name}, defaulting to ${JSON.stringify(fallback)}`,
    );
  }

  // If the value is not empty, parse it to the correct type (inferred from fallback type)
  if (fallback !== null) {
    switch (typeof fallback) {
      case 'boolean': {
        return (value ? value === 'true' : fallback) as R;
      }
      case 'number': {
        return (Number.parseInt(value) || fallback) as R;
      }
    }
  }

  return (value || fallback) as R;
}

export const production = getenv('NODE_ENV') === 'production';

/**
 * Commit SHA of the build, injected at image build time
 */
export const gitSha: string = getenv('GIT_SHA', 'unknown');

/**
 * Application domain (without protocol)
 */
export const domain = getenv('DOMAIN', 'localhost:8181');

export const docker: boolean = getenv('DOCKER', false);

export const protectSyncRoute: boolean = getenv('PROTECT_SYNC_ROUTE', true);

export const requestLogging: boolean = getenv('REQUEST_LOGGING', false);

/**
 * Serve a course's whole quiz pool (`content.getCourseQuizQuestions`, the
 * exam of the diploma taken in the browser). Off unless
 * `COURSE_QUIZ_POOL=true`.
 */
export const courseQuizPool: boolean = getenv('COURSE_QUIZ_POOL', false);

/**
 * Real application domain (without trailing slash)
 */
export const domainUrl = getenv('DOMAIN_URL', 'http://localhost:8181');

export const sendgrid: SendGridConfig = {
  email: getenv('SENDGRID_EMAIL', null),
  enable: getenv('SENDGRID_ENABLE', false),
  key: getenv('SENDGRID_KEY', null),
};

export const postgres: PostgresClientConfig = {
  database: getenv('POSTGRES_DB'),
  host: getenv('POSTGRES_HOST', 'localhost'),
  password: getenv('POSTGRES_PASSWORD'),
  port: getenv('POSTGRES_PORT', 5432),
  username: getenv('POSTGRES_USER'),
};

export const sync: GitHubSyncConfig = {
  cdnPath: getenv('CDN_PATH', '/tmp/cdn'),
  syncPath: getenv('SYNC_PATH', '/tmp/sync'),
  publicRepositoryUrl: getenv('DATA_REPOSITORY_URL'),
  publicRepositoryBranch: getenv('DATA_REPOSITORY_BRANCH', 'main'),
  privateRepositoryUrl: getenv('PRIVATE_DATA_REPOSITORY_URL', null),
  privateRepositoryBranch: getenv('PRIVATE_DATA_REPOSITORY_BRANCH', 'main'),
  githubAccessToken: getenv('GITHUB_ACCESS_TOKEN', null),
  githubPrToken: getenv('GITHUB_PR_TOKEN', null),
};

export const session: SessionConfig = {
  cookieName: getenv('SESSION_COOKIE_NAME', 'session'),
  domain: production ? domain : undefined,
  maxAge: getenv('SESSION_MAX_AGE', 1000 * 60 * 60 * 24 * 7), // 1 week
  // The secret signs session cookies: with a known default, anyone who learns
  // a session id can sign a valid cookie for it. Production refuses to start
  // without it.
  secret: production
    ? getenv('SESSION_SECRET')
    : getenv('SESSION_SECRET', 'super secret'),
  secure: production,
};

export const stripe: StripeConfig = {
  endpointSecret: getenv('STRIPE_ENDPOINT_SECRET', null),
  publicKey: getenv('VITE_STRIPE_PUBLIC', null),
  secret: getenv('STRIPE_SECRET', ''),
};

export const swissBitcoinPay: SwissBitcoinPayConfig = {
  apiKey: getenv('SBP_API_KEY', null),
  hmacSecret: getenv('SBP_HMAC_SECRET', null),
  proxyUrl: getenv('PUBLIC_PROXY_URL', null),
};

const rpcUrl = getenv('OTS_RPC_URL', null);
const rpcUser = getenv('OTS_RPC_USER', null);
const rpcPassword = getenv('OTS_RPC_PASSWORD', null);
const pgpKeyPath = docker ? '/tmp/key.asc' : getenv('OTS_PGP_KEY_PATH', null);
export const opentimestamps: OpenTimestampsConfig = {
  armoredKey: pgpKeyPath
    ? (() => {
        try {
          return fs.readFileSync(pgpKeyPath, 'utf8');
        } catch (err) {
          throw new Error(
            `Failed to read PGP key from path "${pgpKeyPath}": ${(err as Error).message}`,
          );
        }
      })()
    : '',
  passphrase: getenv('OTS_PGP_KEY_PASSPHRASE', null),
  rpc:
    rpcUrl && rpcUser
      ? { password: rpcPassword, url: rpcUrl, user: rpcUser }
      : undefined,
};

export const s3: S3Config = {
  accessKey: getenv('S3_ACCESS_KEY').trim(),
  bucket: getenv('S3_BUCKET').trim(),
  endpoint: getenv('S3_ENDPOINT').trim(),
  region: getenv('S3_REGION').trim(),
  secretKey: getenv('S3_SECRET_KEY').trim(),
};

export const typesense: TypesenseConfig = {
  apiKey: getenv('TYPESENSE_API_KEY', 'xyz'),
  nodes: getenv('TYPESENSE_NODES', 'http://typesense:8108')
    .split(',')
    .map((url) => ({ url })),
};

export const groq: GroqConfig = {
  apiKey: getenv('GROQ_API_KEY', ''),
};
