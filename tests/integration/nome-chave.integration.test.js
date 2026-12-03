/**
 * Integração do estágio 1 (nome_chave) contra um Postgres de TESTE, com o schema.sql real e o fluxo completo
 * (ProductProcessor + Repository + SQL de verdade). Só roda com TEST_PG_HOST, TEST_PG_PORT, TEST_PG_USER e
 * TEST_PG_PASSWORD definidos. O teste cria e apaga um banco próprio (matcher_test_<id>) no servidor informado:
 * nunca aponte para um servidor cujos bancos você não quer arriscar.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Pool } = require('pg');

jest.mock('../../src/logging', () => ({ info: jest.fn(), warn: jest.fn(), error: jest.fn() }));

const Repository = require('../../src/repository');
const ProductProcessorClass = require('../../src/product-processor');

const { TEST_PG_HOST, TEST_PG_PORT, TEST_PG_USER, TEST_PG_PASSWORD } = process.env;
const temBanco = Boolean(TEST_PG_HOST && TEST_PG_PORT && TEST_PG_USER && TEST_PG_PASSWORD);
const describeSeBanco = temBanco ? describe : describe.skip;
const SCHEMA = path.join(__dirname, '..', '..', '..', 'back_aliases', 'database', 'schema.sql');

describeSeBanco('estágio 1 (nome_chave) com Postgres real', () => {
  const nomeBanco = `matcher_test_${crypto.randomBytes(4).toString('hex')}`;
  let admin;
  let pool;
  let processor;
  const dbOriginal = Repository.db;

  const conectar = (banco) => new Pool({ host: TEST_PG_HOST, port: Number(TEST_PG_PORT), user: TEST_PG_USER, password: TEST_PG_PASSWORD, database: banco });

  const mensagem = (nome, nomeChave, extra = {}) => ({
    id_panfleto: null, nome_estabelecimento: 'Loja Teste', cidade: 'Goiânia', data_inicio: '2026-10-01', data_fim: '2026-12-31',
    nome_produto: nome, preco: 10.5, unidade: 'UN', quantidade: 1, tamanho: '1kg', categoria: 'Alimentos',
    estado_conservacao: null, descricao: null, observacao: null, confianca: 0.98, nome_chave: nomeChave,
    ...extra,
  });
  const q = async (sql, params) => (await pool.query(sql, params)).rows;
  const oficial = async (nome, tamanho, chave, ativo = true) =>
    (await q('INSERT INTO produtos_oficiais (nome, nome_lower, tamanho, nome_chave, ativo) VALUES ($1::varchar, lower(f_unaccent($1::varchar)), $2, $3, $4) RETURNING id', [nome, tamanho, chave, ativo]))[0].id;
  const aliasPorNome = async (nome) => (await q('SELECT * FROM produtos_aliases WHERE nome = $1', [nome]))[0];
  const precosDoAlias = async (id) => (await q('SELECT * FROM precos WHERE produto_alias_id = $1 ORDER BY id', [id]));

  beforeAll(async () => {
    admin = conectar('postgres');
    await admin.query(`CREATE DATABASE "${nomeBanco}"`);
    pool = conectar(nomeBanco);
    await pool.query(fs.readFileSync(SCHEMA, 'utf-8'));
    Repository.db = { query: (t, p) => pool.query(t, p), getClient: () => pool.connect() };
    processor = new ProductProcessorClass();
  });

  afterAll(async () => {
    Repository.db = dbOriginal;
    if (pool) await pool.end();
    if (admin) {
      await admin.query(`DROP DATABASE IF EXISTS "${nomeBanco}" WITH (FORCE)`);
      await admin.end();
    }
  });

  beforeEach(async () => {
    await pool.query('TRUNCATE precos, produtos_aliases, produtos_oficiais, supermercado_aliases, supermercado RESTART IDENTITY CASCADE');
  });

  it('um único oficial com a mesma chave: o alias nasce vinculado, com a chave, e o preço vai para os dois', async () => {
    const id = await oficial('Queijo Mussarela Deale Peça ou Pedaço KG', '1kg', '1kg|deale kg mussarela peca pedaco queijo');

    await processor.process(mensagem('Queijo Mussarela Deale KG (Peça ou Pedaço)', '1kg|deale kg mussarela peca pedaco queijo'));

    const alias = await aliasPorNome('Queijo Mussarela Deale KG (Peça ou Pedaço)');
    expect(alias.produto_id_oficial).toBe(id);
    expect(alias.nome_chave).toBe('1kg|deale kg mussarela peca pedaco queijo');
    const precos = await precosDoAlias(alias.id);
    expect(precos).toHaveLength(1);
    expect(precos[0].produto_id_oficial).toBe(id);
    expect(Number(precos[0].valor)).toBe(10.5);
  });

  it('acha o oficial também pela chave de um alias JÁ vinculado a ele', async () => {
    const id = await oficial('Sabonete Dove Original 90g', '90g', null);
    await q(`INSERT INTO produtos_aliases (nome, nome_lower, produto_id_oficial, nome_chave) VALUES ('Sabonete Dove 90gr', 'sabonete dove 90gr', $1, '90g|dove sabonete')`, [id]);

    await processor.process(mensagem('Sabonete Dove 90g', '90g|dove sabonete', { tamanho: '90g' }));

    expect((await aliasPorNome('Sabonete Dove 90g')).produto_id_oficial).toBe(id);
  });

  it('sem oficial equivalente: o alias é criado sem vínculo, mas já com a chave, e o preço fica no alias', async () => {
    await processor.process(mensagem('Produto Inédito 500g', '500g|inedito produto', { tamanho: '500g' }));

    const alias = await aliasPorNome('Produto Inédito 500g');
    expect(alias.produto_id_oficial).toBeNull();
    expect(alias.nome_chave).toBe('500g|inedito produto');
    expect(await precosDoAlias(alias.id)).toHaveLength(1);
  });

  it('dois oficiais com a mesma chave (duplicata no catálogo): não vincula', async () => {
    await oficial('Abacate kg', '1kg', '1kg|abacate');
    await oficial('Abacate 1kg', '1kg', '1kg|abacate');

    await processor.process(mensagem('Abacate Quilo', '1kg|abacate'));

    expect((await aliasPorNome('Abacate Quilo')).produto_id_oficial).toBeNull();
  });

  it('não vincula a oficial inativo', async () => {
    await oficial('Abacate kg', '1kg', '1kg|abacate', false);

    await processor.process(mensagem('Abacate Quilo', '1kg|abacate'));

    expect((await aliasPorNome('Abacate Quilo')).produto_id_oficial).toBeNull();
  });

  it('nomes muito parecidos mas com chaves diferentes NÃO se juntam (a regra antiga de 0,8 juntava)', async () => {
    const xg = await oficial('Fralda Looping Mega XG 22 unidades', '22 unidades', '22un|fralda looping mega xg');

    await processor.process(mensagem('Fralda Looping Mega XXG 22 unidades', '22un|fralda looping mega xxg', { tamanho: '22 unidades' }));

    const alias = await aliasPorNome('Fralda Looping Mega XXG 22 unidades');
    expect(alias.produto_id_oficial).toBeNull();
    expect(alias.produto_id_oficial).not.toBe(xg);
  });

  it('alias que já existia sem oficial e sem chave: ao ser reenviado com a chave, ganha a chave e o vínculo', async () => {
    const id = await oficial('Arroz Titular 5kg', '5kg', '5kg|arroz titular');
    await q(`INSERT INTO produtos_aliases (nome, nome_lower, tamanho) VALUES ('Arroz Titular Pacote 5kg', 'arroz titular pacote 5kg', '5kg')`);

    await processor.process(mensagem('Arroz Titular Pacote 5kg', '5kg|arroz titular', { tamanho: '5kg' }));

    const alias = await aliasPorNome('Arroz Titular Pacote 5kg');
    expect(alias.produto_id_oficial).toBe(id);
    expect(alias.nome_chave).toBe('5kg|arroz titular');
    expect((await precosDoAlias(alias.id))[0].produto_id_oficial).toBe(id);
  });

  it('alias já vinculado a um oficial mantém o vínculo, mesmo que a chave aponte para outro', async () => {
    const a = await oficial('Produto A', '1kg', null);
    const b = await oficial('Produto B', '1kg', '1kg|chave b');
    await q(`INSERT INTO produtos_aliases (nome, nome_lower, produto_id_oficial) VALUES ('Alias Antigo', 'alias antigo', $1)`, [a]);

    await processor.process(mensagem('Alias Antigo', '1kg|chave b'));

    const alias = await aliasPorNome('Alias Antigo');
    expect(alias.produto_id_oficial).toBe(a);
    expect(alias.produto_id_oficial).not.toBe(b);
    expect(alias.nome_chave).toBe('1kg|chave b');   // a chave ausente é preenchida; o vínculo não muda
  });

  it('alias existente com chave diferente: a chave antiga é mantida', async () => {
    await q(`INSERT INTO produtos_aliases (nome, nome_lower, nome_chave) VALUES ('Café Pilão', 'cafe pilao', '500g|cafe pilao')`);

    await processor.process(mensagem('Café Pilão', '1kg|cafe pilao'));

    expect((await aliasPorNome('Café Pilão')).nome_chave).toBe('500g|cafe pilao');
  });

  it('nome exato de um oficial: usa o oficial e grava a chave nele quando ainda não tem', async () => {
    const id = await oficial('Açúcar Cristal União 5kg', '5kg', null);

    await processor.process(mensagem('Açúcar Cristal União 5kg', '5kg|acucar cristal uniao', { tamanho: '5kg' }));

    expect((await q('SELECT nome_chave FROM produtos_oficiais WHERE id = $1', [id]))[0].nome_chave).toBe('5kg|acucar cristal uniao');
    expect(await q('SELECT 1 FROM produtos_aliases')).toHaveLength(0);                      // não cria alias
    expect((await q('SELECT * FROM precos'))[0].produto_id_oficial).toBe(id);
  });

  it('o nome exato de um oficial não sobrescreve uma chave que ele já tem', async () => {
    const id = await oficial('Açúcar Cristal União 5kg', '5kg', '5kg|chave antiga');

    await processor.process(mensagem('Açúcar Cristal União 5kg', '5kg|chave nova', { tamanho: '5kg' }));

    expect((await q('SELECT nome_chave FROM produtos_oficiais WHERE id = $1', [id]))[0].nome_chave).toBe('5kg|chave antiga');
  });

  it('mensagem antiga, sem nome_chave: cria o alias como sempre, sem tocar na coluna da chave', async () => {
    await processor.process(mensagem('Produto Sem Chave 1kg', undefined));

    const alias = await aliasPorNome('Produto Sem Chave 1kg');
    expect(alias.nome_chave).toBeNull();
    expect(alias.produto_id_oficial).toBeNull();
    expect(await precosDoAlias(alias.id)).toHaveLength(1);
  });

  it('o mesmo produto enviado duas vezes não duplica o alias, e cada envio guarda seu preço', async () => {
    await oficial('Leite Italac 1L', '1L', '1L|italac leite');

    await processor.process(mensagem('Leite Longa Vida Italac 1L', '1L|italac leite', { tamanho: '1L', preco: 4.99 }));
    await processor.process(mensagem('Leite Longa Vida Italac 1L', '1L|italac leite', { tamanho: '1L', preco: 5.19 }));

    expect(await q(`SELECT 1 FROM produtos_aliases WHERE nome = 'Leite Longa Vida Italac 1L'`)).toHaveLength(1);
    const alias = await aliasPorNome('Leite Longa Vida Italac 1L');
    expect((await precosDoAlias(alias.id)).map((p) => Number(p.valor))).toEqual([4.99, 5.19]);
  });
});
