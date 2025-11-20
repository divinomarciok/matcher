DROP TABLE IF EXISTS sugestoes_vinculo_produto CASCADE;
DROP TABLE IF EXISTS llm_extractions CASCADE;
DROP TABLE IF EXISTS precos CASCADE;
DROP TABLE IF EXISTS estado_conservacao CASCADE;
DROP TABLE IF EXISTS produtos_aliases CASCADE;
DROP TABLE IF EXISTS produtos_oficiais CASCADE;
DROP TABLE IF EXISTS supermercado_aliases CASCADE;
DROP TABLE IF EXISTS supermercado CASCADE;
DROP TABLE IF EXISTS categoria CASCADE;
DROP TABLE IF EXISTS offer_images CASCADE;

DROP TABLE IF EXISTS rede CASCADE;

CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;

CREATE OR REPLACE FUNCTION f_unaccent(text)
RETURNS text AS
$func$
SELECT unaccent('unaccent', $1)
$func$  LANGUAGE sql IMMUTABLE;

CREATE TABLE estado_conservacao (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(255) NOT NULL UNIQUE
);

CREATE TABLE categoria (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(100) NOT NULL UNIQUE,
    nome_lower TEXT,
    descricao TEXT,
    ativa BOOLEAN DEFAULT TRUE,
    data_create TIMESTAMP DEFAULT NOW()
);

CREATE TABLE rede (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(150) NOT NULL UNIQUE
);

CREATE TABLE produtos_oficiais (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(200) NOT NULL,
    nome_lower TEXT,
    descricao TEXT,
    unidade VARCHAR(50),
    tamanho VARCHAR(50),
    quantidade VARCHAR(50),
    codbarra VARCHAR(50) UNIQUE,
    ncm VARCHAR(20),
    cean VARCHAR(20),
    marca VARCHAR(100),
    categoria_id INT REFERENCES categoria(id) ON DELETE SET NULL,
    estado_conservacao_id INT REFERENCES estado_conservacao(id) ON DELETE SET NULL,
    image_id VARCHAR(255) NULL,
    imagem TEXT,
    ativo BOOLEAN DEFAULT TRUE,
    data_create TIMESTAMP DEFAULT NOW()
);

CREATE TABLE produtos_aliases (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(200) NOT NULL,
    nome_lower TEXT,
    descricao TEXT,
    unidade VARCHAR(50),
    tamanho VARCHAR(50),
    quantidade VARCHAR(50),
    ncm VARCHAR(20),
    cean VARCHAR(20),
    marca VARCHAR(100),
    categoria VARCHAR(100),
    produto_id_oficial INT REFERENCES produtos_oficiais(id) ON DELETE SET NULL,
    image_id VARCHAR(255) NULL,
    data_create TIMESTAMP DEFAULT NOW()
);

CREATE TABLE supermercado (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(150) NOT NULL,
    nome_lower TEXT,
    cidade VARCHAR(100),
    bairro VARCHAR(100),
    cep VARCHAR(15),
    rede_id INT REFERENCES rede(id) ON DELETE SET NULL,
    data_create TIMESTAMP DEFAULT NOW()
);

CREATE TABLE supermercado_aliases (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(150) NOT NULL,
    nome_lower TEXT,
    supermercado_id INT REFERENCES supermercado(id) ON DELETE CASCADE,
    data_create TIMESTAMP DEFAULT NOW()
);

CREATE TABLE precos (
    id SERIAL PRIMARY KEY,
    valor NUMERIC(10,2) NOT NULL,
    produto_id_oficial INT REFERENCES produtos_oficiais(id) ON DELETE CASCADE,
    produto_alias_id INT REFERENCES produtos_aliases(id) ON DELETE CASCADE NOT NULL,
    supermercado_id INT REFERENCES supermercado(id) ON DELETE CASCADE,
    data_inicio_vigencia TIMESTAMP NULL,
    data_fim_vigencia TIMESTAMP NULL,
    data_create TIMESTAMP DEFAULT NOW()
);

CREATE TABLE offer_images (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    file_path VARCHAR(255) NOT NULL UNIQUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE llm_extractions (
    id SERIAL PRIMARY KEY,
    image_id VARCHAR(255) NOT NULL,
    raw_response JSONB NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE sugestoes_vinculo_produto (
    produto_alias_id INT REFERENCES produtos_aliases(id) ON DELETE CASCADE,
    produto_oficial_id INT REFERENCES produtos_oficiais(id) ON DELETE CASCADE,
    similaridade NUMERIC(5, 4) NOT NULL,
    data_sugestao TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    PRIMARY KEY (produto_alias_id, produto_oficial_id)
);


CREATE INDEX idx_produtos_oficiais_categoria ON produtos_oficiais (categoria_id);
CREATE INDEX idx_precos_prod_super ON precos (produto_id_oficial, supermercado_id);
CREATE INDEX idx_llm_extractions_image_id ON llm_extractions (image_id);

-- Índices para buscas normalizadas via nome_lower
CREATE INDEX idx_categoria_nome_lower ON categoria USING gin (nome_lower gin_trgm_ops);
CREATE INDEX idx_supermercado_nome_lower ON supermercado USING gin (nome_lower gin_trgm_ops);
CREATE INDEX idx_supermercado_aliases_nome_lower ON supermercado_aliases USING gin (nome_lower gin_trgm_ops);
CREATE INDEX idx_produtos_oficiais_nome_lower ON produtos_oficiais USING gin (nome_lower gin_trgm_ops);
CREATE INDEX idx_produtos_aliases_nome_lower ON produtos_aliases USING gin (nome_lower gin_trgm_ops);