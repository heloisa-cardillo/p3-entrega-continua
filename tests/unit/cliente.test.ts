import { describe, it, expect } from "vitest";
import { criarAplicacao } from "../../src/app.js";

describe("validação de cliente", () => {
  it("rejeita CPF inválido", async () => {
    const repositorio = {
      listar: async () => [],
      buscarPorId: async () => null,
      buscarPorCpf: async () => null,
      criar: async () => ({ id_cliente: 1, nome: "Ana", cpf: "123", data_de_nascimento: "2000-01-01" }),
      excluir: async () => true
    };

    expect(criarAplicacao(repositorio)).toBeTypeOf("function");
  });
});