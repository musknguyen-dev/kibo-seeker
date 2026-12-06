export type Cluster = 'devnet' | 'mainnet';
export type CgPlan = 'public' | 'demo' | 'pro';

export interface Env {
  DB: D1Database;
  KV: KVNamespace;
  // vars
  CLUSTER: string;
  SIWS_DOMAIN: string;
  RPC_DEVNET: string;
  RPC_MAINNET: string;
  CG_PLAN: string;
  // secrets
  JWT_SECRET?: string;
  KIBO_AUTHORITY_SECRET?: string;
  CG_API_KEY?: string;
  JUP_API_KEY?: string;
  JUP_REFERRAL_ACCOUNT?: string;
  KIBO_TOKEN_MINT?: string; // devnet $KIBO reward mint (scripts/create-kibo-token.mjs)
}

export type AppVariables = {
  wallet?: string;
};

export type AppEnv = { Bindings: Env; Variables: AppVariables };
