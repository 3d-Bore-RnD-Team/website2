import { expect, it } from "vitest";
import { boundary } from "./index.ts";

it("keeps the server module on its own side of the import ban", () => {
  expect(boundary).toBe("server");
});
