import { describe, expectTypeOf, it } from "vitest";
import { api } from "@/lib/api";
import type { SubjectRequestForm } from "@/schemas/subject-request";

describe("api", () => {
  it("createRequest recebe o mesmo tipo do formulário do titular", () => {
    expectTypeOf(api.createRequest).parameter(0).toEqualTypeOf<SubjectRequestForm>();
  });
});
