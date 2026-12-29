import { describe, expect, it } from "vitest";
import { splitHeroTitle } from "../src/lib/hero-title";

describe("splitHeroTitle", () => {
  it("breaks the homepage H1 at the natural phrase boundary", () => {
    const title = "StreamEast \u2013 Free Live Sports Streaming";
    const lines = splitHeroTitle(title);
    expect(lines).toEqual({ first: "StreamEast \u2013 Free", rest: "Live Sports Streaming" });
    expect(`${lines.first} ${lines.rest}`).toBe(title);
  });

  it("normalizes whitespace without changing the words", () => {
    expect(splitHeroTitle("  StreamEast \u2013  Free   Live Sports Streaming  ")).toEqual({
      first: "StreamEast \u2013 Free",
      rest: "Live Sports Streaming"
    });
  });

  it("keeps short titles on one line", () => {
    expect(splitHeroTitle("StreamEast Live")).toEqual({ first: "StreamEast Live", rest: "" });
    expect(splitHeroTitle("One Two Three")).toEqual({ first: "One Two Three", rest: "" });
  });
});
