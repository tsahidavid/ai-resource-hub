import { describe, expect, it } from "vitest";
import { getAiProvider } from "@/lib/ai/provider";

describe("rule-based AI provider", () => {
  const ai = getAiProvider();
  it("is free and deterministic", () => {
    expect(ai.paid).toBe(false);
    expect(ai.id).toBe("rules");
  });
  it("classifies a GitHub repo as open source", async () => {
    const s = await ai.classify({ url: "https://github.com/acme/ui-kit", title: "ui-kit", topics: ["react", "components"], isGithubRepo: true });
    expect(s.openSource).toBe(true);
    expect(s.pricing).toBe("free");
  });
  it("finds links and known tools in a caption", async () => {
    const lib = [
      { id: "1", name: "Godly", url: "https://godly.website/" },
      { id: "2", name: "Beui", url: "https://beui.dev/" },
      { id: "3", name: "Unrelated", url: "https://nothing.example/" },
    ];
    const d = await ai.digestSource("3 sites I love: Godly, beui.dev and https://new.example/tool", lib);
    expect(d.urls).toContain("https://new.example/tool");
    expect(d.mentions.map((m) => m.resourceId).sort()).toEqual(["1", "2"]);
    expect(d.mentions.find((m) => m.resourceId === "2")?.reason).toBe("domain");
  });
});
