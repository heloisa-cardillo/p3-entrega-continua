import { describe, it, expect } from "vitest";
import Fastify from "fastify";
import { criarAplicacao } from "../../src/app.js";

describe("integração das rotas", () => {
  it("retorna status da API no health check", async () => {
    const repositorio = {
      listar: async () => [],
      buscarPorId: async () => null,
      buscarPorCpf: async () => null,
      criar: async () => ({
        id_cliente: 1,
        nome: "Ana",
        cpf: "12345678901",
        data_de_nascimento: "2000-01-01"
      }),
      excluir: async () => true
    };

    const app = Fastify();
    await app.register(criarAplicacao(repositorio));
    const resposta = await app.inject({ method: "GET", url: "/health" });

    expect(resposta.statusCode).toBe(200);
    expect(resposta.json().status).toBe("ok");
    await app.close();
  });
});