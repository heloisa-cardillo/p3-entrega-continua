import { describe, it, expect, beforeAll, afterAll } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import mysql, { type Pool } from "mysql2/promise";
import { criarAplicacao } from "../../src/app.js";
import { MySqlClienteRepository } from "../../src/repositories/mysql-cliente-repository.js";

// Usa o MySQL real que o pipeline sobe como serviço, sem repositório falso.
describe("integração com o MySQL", () => {
  let pool: Pool;
  let app: FastifyInstance;

  beforeAll(async () => {
    pool = mysql.createPool({
      host: process.env.DB_HOST ?? "127.0.0.1",
      port: Number(process.env.DB_PORT ?? 3306),
      user: process.env.DB_USER ?? "app",
      password: process.env.DB_PASSWORD ?? "app_dev_password",
      database: process.env.DB_NAME ?? "cadastro_clientes",
      dateStrings: true
    });

    app = Fastify();
    await app.register(criarAplicacao(new MySqlClienteRepository(pool)));
  });

  afterAll(async () => {
    await app.close();
    await pool.end();
  });

  it("health check confirma a conexão com o banco", async () => {
    const resposta = await app.inject({ method: "GET", url: "/health" });

    expect(resposta.statusCode).toBe(200);
    expect(resposta.json()).toEqual({ status: "ok", database: "connected" });
  });

  it("cadastra, consulta e exclui um cliente no banco", async () => {
    const cpf = "98765432100";

    const criado = await app.inject({
      method: "POST",
      url: "/clientes",
      payload: { nome: "Maria Teste", cpf, data_de_nascimento: "1995-06-15" }
    });
    expect(criado.statusCode).toBe(201);
    const id = criado.json().id_cliente;

    const consultado = await app.inject({ method: "GET", url: `/clientes/${id}` });
    expect(consultado.statusCode).toBe(200);
    expect(consultado.json()).toMatchObject({ nome: "Maria Teste", cpf, data_de_nascimento: "1995-06-15" });

    const duplicado = await app.inject({
      method: "POST",
      url: "/clientes",
      payload: { nome: "Outra Pessoa", cpf, data_de_nascimento: "2000-01-01" }
    });
    expect(duplicado.statusCode).toBe(409);

    const excluido = await app.inject({ method: "DELETE", url: `/clientes/${id}` });
    expect(excluido.statusCode).toBe(204);

    const aposExclusao = await app.inject({ method: "GET", url: `/clientes/${id}` });
    expect(aposExclusao.statusCode).toBe(404);
  });
});
