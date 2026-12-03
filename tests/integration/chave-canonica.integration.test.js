/**
 * Integração do vínculo pelo SKU (chave_canonica) contra um Postgres de TESTE, com o schema.sql real e o fluxo completo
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

describeSeBanco('vínculo pela chave canônica (SKU) com Postgres real', () => {
  const nomeBanco = `matcher_test_${crypto.randomBytes(4).toString('hex')}`;
  let admin;
  let pool;
  let processor;
  const dbOriginal = Repository.db;

  const conectar = (banco) => new Pool({ host: TEST_PG_HOST, port: Number(TEST_PG_PORT), user: TEST_PG_USER, password: TEST_PG_PASSWORD, database: banco });

  const TRIANGULO = 'triangulo|leite condensado|semidesnatado||395g/UN';
  const mensagem = (nome, chaveCanonica, extra = {}) => ({
    id_panfleto: null, nome_estabelecimento: 'Loja Teste', cidade: 'Goiânia', data_inicio: '2026-10-01', data_fim: '2026-12-31',
    nome_produto: nome, preco: 6.5, unidade: 'UN', quantidade: 1, tamanho: '395g', categoria: 'Laticínios e frios',
    estado_conservacao: null, descricao: null, observacao: null, confianca: 0.98, nome_chave: null,
    marca: 'Triângulo', marca_normalizada: 'triangulo', marca_status: 'com_marca', produto_base: 'Leite Condensado',
    variante: 'Semidesnatado', sabor: null, medida: '395g/UN', chave_canonica: chaveCanonica,
    ...extra,
  });
  const q = async (sql, params) => (await pool.query(sql, params)).rows;
  const oficial = async (nome, chaveCanonica, ativo = true) =>
    (await q('INSERT INTO produtos_oficiais (nome, nome_lower, tamanho, chave_canonica, ativo) VALUES ($1::varchar, lower(f_unaccent($1::varchar)), $2, $3, $4) RETURNING id', [nome, '395g', chaveCanonica, ativo]))[0].id;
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

  it('o caso do Triângulo: nome com palavras a mais/de outra ordem liga ao oficial pela mesma chave canônica, e o preço vai para o oficial', async () => {
    const id = await oficial('Leite Condensado Triângulo Semidesnatado TP 395g', TRIANGULO);

    await processor.process(mensagem('Leite Condensado Triângulo 395g Semidesnatado', TRIANGULO));

    const alias = await aliasPorNome('Leite Condensado Triângulo 395g Semidesnatado');
    expect(alias.produto_id_oficial).toBe(id);
    const precos = await precosDoAlias(alias.id);
    expect(precos).toHaveLength(1);
    expect(precos[0].produto_id_oficial).toBe(id);
    expect(Number(precos[0].valor)).toBe(6.5);
  });

  it('grava os atributos do passo 2 no alias novo', async () => {
    await oficial('Leite Condensado Triângulo Semidesnatado TP 395g', TRIANGULO);

    await processor.process(mensagem('Leite Condensado Triângulo 395g Semidesnatado', TRIANGULO));

    const alias = await aliasPorNome('Leite Condensado Triângulo 395g Semidesnatado');
    expect(alias).toMatchObject({
      marca: 'Triângulo', marca_status: 'com_marca', produto_base: 'Leite Condensado', variante: 'Semidesnatado',
      medida: '395g/UN', chave_canonica: TRIANGULO,
    });
  });

  it('sabor diferente = outra chave = não vincula', async () => {
    await oficial('Detergente Ypê Limão 500ml', 'ype|detergente||limao|500ml/UN');

    await processor.process(mensagem('Detergente Ypê Maçã 500ml', 'ype|detergente||maca|500ml/UN', { marca: 'Ypê', produto_base: 'Detergente', variante: null, medida: '500ml/UN' }));

    expect((await aliasPorNome('Detergente Ypê Maçã 500ml')).produto_id_oficial).toBeNull();
  });

  it('marca diferente = outra chave = não vincula (o medo de ligar marcas diferentes)', async () => {
    await oficial('Leite Condensado Italac Semidesnatado TP 395g', 'italac|leite condensado|semidesnatado||395g/UN');

    await processor.process(mensagem('Leite Condensado Triângulo 395g Semidesnatado', TRIANGULO));

    expect((await aliasPorNome('Leite Condensado Triângulo 395g Semidesnatado')).produto_id_oficial).toBeNull();
  });

  it('variante a mais (Semidesnatado x sem variante) = outra chave = não vincula', async () => {
    await oficial('Leite Condensado Triângulo 395g', 'triangulo|leite condensado|||395g/UN');

    await processor.process(mensagem('Leite Condensado Triângulo 395g Semidesnatado', TRIANGULO));

    expect((await aliasPorNome('Leite Condensado Triângulo 395g Semidesnatado')).produto_id_oficial).toBeNull();
  });

  it('medida diferente (395g x 2kg) = outra chave = não vincula', async () => {
    await oficial('Leite Condensado Triângulo Semidesnatado 2kg', 'triangulo|leite condensado|semidesnatado||2kg/UN');

    await processor.process(mensagem('Leite Condensado Triângulo 395g Semidesnatado', TRIANGULO));

    expect((await aliasPorNome('Leite Condensado Triângulo 395g Semidesnatado')).produto_id_oficial).toBeNull();
  });

  it('dois oficiais com a mesma chave (duplicata no catálogo): não vincula', async () => {
    await oficial('Leite Condensado Triângulo Semidesnatado 395g', TRIANGULO);
    await oficial('Leite Cond. Triângulo Semi 395g', TRIANGULO);

    await processor.process(mensagem('Leite Condensado Triângulo 395g Semidesnatado', TRIANGULO));

    expect((await aliasPorNome('Leite Condensado Triângulo 395g Semidesnatado')).produto_id_oficial).toBeNull();
  });

  it('não vincula a oficial inativo', async () => {
    await oficial('Leite Condensado Triângulo Semidesnatado 395g', TRIANGULO, false);

    await processor.process(mensagem('Leite Condensado Triângulo 395g Semidesnatado', TRIANGULO));

    expect((await aliasPorNome('Leite Condensado Triângulo 395g Semidesnatado')).produto_id_oficial).toBeNull();
  });

  it('Bazar: a chave é gravada mas não vincula', async () => {
    const chave = 'lorenzetti|ducha|maxi 220v||/UN';
    await oficial('Ducha Lorenzetti Maxi 220V', chave);

    await processor.process(mensagem('Ducha Maxi 220V Lorenzetti', chave, { categoria: 'Bazar', marca: 'Lorenzetti', produto_base: 'Ducha', variante: 'Maxi 220V', medida: '/UN' }));

    const alias = await aliasPorNome('Ducha Maxi 220V Lorenzetti');
    expect(alias.produto_id_oficial).toBeNull();
    expect(alias.chave_canonica).toBe(chave);
  });

  it('só olha a chave do próprio oficial: alias antigo vinculado a ele, com a mesma chave, não vale', async () => {
    const id = await oficial('Leite Condensado Italac Semidesnatado 395g', 'italac|leite condensado|semidesnatado||395g/UN');
    // alias antigo (vínculo errado do histórico) guarda a chave do Triângulo e aponta para o oficial da Italac
    await q(`INSERT INTO produtos_aliases (nome, nome_lower, produto_id_oficial, chave_canonica) VALUES ('Leite Cond Triangulo', 'leite cond triangulo', $1, $2)`, [id, TRIANGULO]);

    await processor.process(mensagem('Leite Condensado Triângulo 395g Semidesnatado', TRIANGULO));

    expect((await aliasPorNome('Leite Condensado Triângulo 395g Semidesnatado')).produto_id_oficial).toBeNull();
  });

  it('alias que já existia sem vínculo e sem extração: ganha os atributos e o vínculo quando chega de novo', async () => {
    const id = await oficial('Leite Condensado Triângulo Semidesnatado TP 395g', TRIANGULO);
    await q(`INSERT INTO produtos_aliases (nome, nome_lower, tamanho) VALUES ('Leite Condensado Triângulo 395g Semidesnatado', 'leite condensado triangulo 395g semidesnatado', '395g')`);

    await processor.process(mensagem('Leite Condensado Triângulo 395g Semidesnatado', TRIANGULO));

    const alias = await aliasPorNome('Leite Condensado Triângulo 395g Semidesnatado');
    expect(alias.produto_id_oficial).toBe(id);
    expect(alias).toMatchObject({ marca_status: 'com_marca', produto_base: 'Leite Condensado', chave_canonica: TRIANGULO });
  });

  it('alias que já tinha extração: não é sobrescrito por uma extração diferente', async () => {
    await q(`INSERT INTO produtos_aliases (nome, nome_lower, tamanho, marca_status, produto_base, chave_canonica) VALUES ('Leite Condensado Triângulo 395g Semidesnatado', 'leite condensado triangulo 395g semidesnatado', '395g', 'sem_marca', 'Leite', 'x')`);

    await processor.process(mensagem('Leite Condensado Triângulo 395g Semidesnatado', TRIANGULO));

    const alias = await aliasPorNome('Leite Condensado Triângulo 395g Semidesnatado');
    expect(alias).toMatchObject({ marca_status: 'sem_marca', produto_base: 'Leite', chave_canonica: 'x' });
  });

  it('nome exato de um oficial sem extração: o oficial recebe os atributos (e a chave passa a valer para os próximos)', async () => {
    const id = await oficial('Leite Condensado Triângulo 395g Semidesnatado', null);

    await processor.process(mensagem('Leite Condensado Triângulo 395g Semidesnatado', TRIANGULO));

    const [o] = await q('SELECT * FROM produtos_oficiais WHERE id = $1', [id]);
    expect(o).toMatchObject({ marca_status: 'com_marca', produto_base: 'Leite Condensado', variante: 'Semidesnatado', chave_canonica: TRIANGULO });
    // e um nome escrito de outro jeito agora liga a ele pelo SKU
    await processor.process(mensagem('Triângulo Leite Condensado Semi 395g', TRIANGULO));
    expect((await aliasPorNome('Triângulo Leite Condensado Semi 395g')).produto_id_oficial).toBe(id);
  });

  it('mensagem do flyer antigo (sem nenhum campo novo): segue como antes, sem erro', async () => {
    const antiga = mensagem('Produto Antigo 395g', null);
    ['marca', 'marca_normalizada', 'marca_status', 'produto_base', 'variante', 'sabor', 'medida', 'chave_canonica'].forEach((c) => delete antiga[c]);

    await processor.process(antiga);

    const alias = await aliasPorNome('Produto Antigo 395g');
    expect(alias.produto_id_oficial).toBeNull();
    expect(alias.marca_status).toBeNull();
    expect(await precosDoAlias(alias.id)).toHaveLength(1);
  });

  it('atributo maior que a coluna: o produto é criado sem os atributos e o preço não se perde', async () => {
    await processor.process(mensagem('Produto Gigante 395g', TRIANGULO, { produto_base: 'x'.repeat(150) }));

    const alias = await aliasPorNome('Produto Gigante 395g');
    expect(alias).toBeTruthy();
    expect(alias.produto_base).toBeNull();
    expect(await precosDoAlias(alias.id)).toHaveLength(1);
  });
});
