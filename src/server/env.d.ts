import type { PublicAdmin } from "./login.ts";

declare global {
  namespace App {
    interface Locals {
      admin: PublicAdmin | null;
    }
  }
}

export {};
