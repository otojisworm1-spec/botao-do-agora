import { describe, expect, it } from "vitest";
import { legacyRedirect } from "./legacy-redirects";

const r = (u: string) => legacyRedirect(new URL(u));

describe("legacyRedirect", () => {
  it("não mexe nos endereços novos", () => {
    expect(r("https://botaodoagora.com/")).toBeNull();
    expect(r("https://botaodoagora.com/login")).toBeNull();
    expect(r("https://botaodoagora.com/inicio")).toBeNull();
  });

  it("leva as rotas antigas para as novas", () => {
    expect(r("https://botaodoagora.com/auth/login")).toBe("https://botaodoagora.com/login");
    expect(r("https://botaodoagora.com/auth/signup/")).toBe("https://botaodoagora.com/signup");
    expect(r("https://botaodoagora.com/auth/forgot-password")).toBe(
      "https://botaodoagora.com/esqueceu-a-senha",
    );
    expect(r("https://botaodoagora.com/auth/confirme-seu-email?email=a%40b.com")).toBe(
      "https://botaodoagora.com/confirme-seu-email?email=a%40b.com",
    );
  });

  it("mantém o código do link de nova senha", () => {
    expect(r("https://botaodoagora.com/reset-password?code=abc")).toBe(
      "https://botaodoagora.com/redefinir-senha?code=abc",
    );
  });

  it("leva o subdomínio app. para o domínio principal", () => {
    expect(r("https://app.botaodoagora.com/")).toBe("https://botaodoagora.com/login");
    expect(r("https://app.botaodoagora.com/perfil")).toBe("https://botaodoagora.com/perfil");
    expect(r("https://app.botaodoagora.com/reset-password?code=x")).toBe(
      "https://botaodoagora.com/redefinir-senha?code=x",
    );
  });

  it("leva o www para o domínio sem www, mantendo o caminho", () => {
    expect(r("https://www.botaodoagora.com/")).toBe("https://botaodoagora.com/");
    expect(r("https://www.botaodoagora.com/login?x=1")).toBe("https://botaodoagora.com/login?x=1");
    expect(r("https://www.botaodoagora.com/auth/login")).toBe("https://botaodoagora.com/login");
  });
});
