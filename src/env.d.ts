import type { PublicAdmin } from "./server/login.ts";

declare global {
  namespace App {
    interface Locals {
      admin: PublicAdmin | null;
    }
  }
}

export {};
